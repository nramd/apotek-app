import "server-only";
import { DiscountType, Prisma } from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D, roundMoney } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type {
  VoucherCreateInput,
  VoucherValidateInput,
} from "@/lib/validation/promo";
import type {
  VoucherDto,
  VoucherValidationResultDto,
} from "@/server/promo/dto";

function formatWibDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(d);
}

export function computeVoucherDiscountAmount(
  voucher: {
    discountType: DiscountType;
    discountValue: Prisma.Decimal;
    maxDiscountValue: Prisma.Decimal | null;
  },
  eligibleSubtotal: Prisma.Decimal,
): Prisma.Decimal {
  if (eligibleSubtotal.lte(0)) return D(0);
  let disc =
    voucher.discountType === DiscountType.PERCENT
      ? roundMoney(eligibleSubtotal.mul(D(voucher.discountValue)).div(100))
      : roundMoney(D(voucher.discountValue));
  if (voucher.maxDiscountValue && disc.gt(D(voucher.maxDiscountValue))) {
    disc = roundMoney(D(voucher.maxDiscountValue));
  }
  return Prisma.Decimal.min(eligibleSubtotal, disc);
}

export async function listVouchers(ctx: ApotekContext): Promise<VoucherDto[]> {
  const rows = await prisma.voucher.findMany({
    where: { apotekId: ctx.apotek.id },
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    include: { _count: { select: { redemptions: true } } },
  });

  return rows.map((v) => ({
    id: v.id,
    code: v.code,
    name: v.name,
    discountType: v.discountType,
    discountValue: v.discountValue.toFixed(2),
    maxDiscountValue: v.maxDiscountValue
      ? v.maxDiscountValue.toFixed(2)
      : null,
    minPurchaseAmount: v.minPurchaseAmount.toFixed(2),
    requireCustomer: v.requireCustomer,
    membershipCode: v.membershipCode,
    startsAt: formatWibDate(v.startsAt),
    endsAt: formatWibDate(v.endsAt),
    quota: v.quota,
    usedCount: v.usedCount,
    maxUsesPerCustomer: v.maxUsesPerCustomer,
    redemptionCount: v._count.redemptions,
    isActive: v.isActive,
    notes: v.notes,
  }));
}

export async function createVoucher(
  ctx: ApotekContext,
  input: VoucherCreateInput,
): Promise<VoucherDto> {
  const createdId = await prisma.$transaction(async (tx) => {
    const dup = await tx.voucher.findUnique({
      where: { apotekId_code: { apotekId: ctx.apotek.id, code: input.code } },
      select: { id: true },
    });
    if (dup) {
      throw new AppError(
        409,
        "DUPLICATE_CODE",
        `Kode voucher "${input.code}" sudah digunakan.`,
      );
    }

    const created = await tx.voucher.create({
      data: {
        apotekId: ctx.apotek.id,
        code: input.code,
        name: input.name,
        discountType: input.discountType,
        discountValue: roundMoney(D(input.discountValue)),
        maxDiscountValue: input.maxDiscountValue
          ? roundMoney(D(input.maxDiscountValue))
          : null,
        minPurchaseAmount: roundMoney(D(input.minPurchaseAmount)),
        requireCustomer: input.requireCustomer,
        membershipCode: input.membershipCode ?? null,
        startsAt: new Date(`${input.startsAt}T00:00:00+07:00`),
        endsAt: new Date(`${input.endsAt}T23:59:59.999+07:00`),
        quota: input.quota ?? null,
        maxUsesPerCustomer: input.maxUsesPerCustomer ?? null,
        isActive: input.isActive,
        notes: input.notes ?? null,
      },
      select: { id: true },
    });

    return created.id;
  });

  const rows = await listVouchers(ctx);
  return rows.find((r) => r.id === createdId)!;
}

export async function toggleVoucher(
  ctx: ApotekContext,
  id: string,
  isActive: boolean,
): Promise<VoucherDto> {
  const existing = await prisma.voucher.findFirst({
    where: { id, apotekId: ctx.apotek.id },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError(404, "VOUCHER_NOT_FOUND", "Voucher tidak ditemukan.");
  }

  await prisma.voucher.update({
    where: { id },
    data: { isActive },
  });

  const rows = await listVouchers(ctx);
  return rows.find((r) => r.id === id)!;
}

export async function validateVoucherPreview(
  ctx: ApotekContext,
  input: VoucherValidateInput,
): Promise<VoucherValidationResultDto> {
  const code = input.code.trim().toUpperCase();
  const voucher = await prisma.voucher.findUnique({
    where: { apotekId_code: { apotekId: ctx.apotek.id, code } },
  });

  if (!voucher) {
    throw new AppError(404, "VOUCHER_NOT_FOUND", `Kode voucher "${code}" tidak ditemukan.`);
  }
  if (!voucher.isActive) {
    throw new AppError(409, "VOUCHER_INACTIVE", `Voucher "${code}" sedang dinonaktifkan.`);
  }

  const now = new Date();
  if (now < voucher.startsAt || now > voucher.endsAt) {
    throw new AppError(
      409,
      "VOUCHER_EXPIRED",
      `Voucher "${code}" di luar periode berlaku.`,
    );
  }
  if (voucher.quota !== null && voucher.usedCount >= voucher.quota) {
    throw new AppError(
      409,
      "VOUCHER_QUOTA_EXCEEDED",
      `Kuota voucher "${code}" telah habis.`,
    );
  }

  const subtotal = roundMoney(D(input.subtotal));
  if (subtotal.lt(D(voucher.minPurchaseAmount))) {
    throw new AppError(
      400,
      "VOUCHER_MIN_PURCHASE",
      `Minimal belanja untuk voucher "${code}" adalah ${D(voucher.minPurchaseAmount).toFixed(2)}.`,
    );
  }

  if (voucher.requireCustomer || voucher.membershipCode || voucher.maxUsesPerCustomer) {
    if (!input.customerId) {
      throw new AppError(
        400,
        "VOUCHER_CUSTOMER_REQUIRED",
        `Voucher "${code}" wajib memilih data Pelanggan / Member.`,
      );
    }
    const cust = await prisma.contact.findFirst({
      where: { id: input.customerId, apotekId: ctx.apotek.id, deletedAt: null },
      include: { customerProfile: true },
    });
    if (!cust) {
      throw new AppError(400, "INVALID_CUSTOMER", "Pelanggan tidak valid.");
    }
    if (
      voucher.membershipCode &&
      cust.customerProfile?.membershipCode !== voucher.membershipCode
    ) {
      throw new AppError(
        400,
        "VOUCHER_MEMBERSHIP_MISMATCH",
        `Voucher "${code}" khusus untuk kategori member "${voucher.membershipCode}".`,
      );
    }
    if (voucher.maxUsesPerCustomer !== null) {
      const custRedemptions = await prisma.voucherRedemption.count({
        where: {
          apotekId: ctx.apotek.id,
          voucherId: voucher.id,
          customerId: cust.id,
          saleInvoice: { isVoided: false },
        },
      });
      if (custRedemptions >= voucher.maxUsesPerCustomer) {
        throw new AppError(
          409,
          "VOUCHER_CUSTOMER_LIMIT",
          `Batas pemakaian voucher "${code}" untuk pelanggan ini sudah tercapai.`,
        );
      }
    }
  }

  const discountAmount = computeVoucherDiscountAmount(voucher, subtotal);

  return {
    voucherId: voucher.id,
    code: voucher.code,
    name: voucher.name,
    discountType: voucher.discountType,
    discountValue: voucher.discountValue.toFixed(2),
    maxDiscountValue: voucher.maxDiscountValue
      ? voucher.maxDiscountValue.toFixed(2)
      : null,
    discountAmount: discountAmount.toFixed(2),
  };
}
