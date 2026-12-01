import "server-only";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D, roundMoney, roundQty } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type { ProductPromoCreateInput } from "@/lib/validation/promo";
import type { ProductPromoDto } from "@/server/promo/dto";

function formatWibDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(d);
}

export async function listProductPromos(
  ctx: ApotekContext,
  opts?: { activeOnly?: boolean },
): Promise<ProductPromoDto[]> {
  const now = new Date();
  const rows = await prisma.productPromoDiscount.findMany({
    where: {
      apotekId: ctx.apotek.id,
      ...(opts?.activeOnly
        ? {
            isActive: true,
            startsAt: { lte: now },
            endsAt: { gte: now },
          }
        : {}),
    },
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    include: {
      product: { select: { name: true } },
      packagingUnit: { select: { label: true } },
    },
  });

  return rows
    .filter((p) =>
      opts?.activeOnly ? p.quota === null || p.usedCount < p.quota : true,
    )
    .map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      productId: p.productId,
      productName: p.product.name,
      packagingUnitId: p.packagingUnitId,
      packagingUnitLabel: p.packagingUnit?.label ?? null,
      discountType: p.discountType,
      discountValue: p.discountValue.toFixed(2),
      minQty: p.minQty.toFixed(4),
      startsAt: formatWibDate(p.startsAt),
      endsAt: formatWibDate(p.endsAt),
      quota: p.quota,
      usedCount: p.usedCount,
      isActive: p.isActive,
      notes: p.notes,
    }));
}

export async function createProductPromo(
  ctx: ApotekContext,
  input: ProductPromoCreateInput,
): Promise<ProductPromoDto> {
  const createdId = await prisma.$transaction(async (tx) => {
    const dup = await tx.productPromoDiscount.findUnique({
      where: { apotekId_code: { apotekId: ctx.apotek.id, code: input.code } },
      select: { id: true },
    });
    if (dup) {
      throw new AppError(
        409,
        "DUPLICATE_CODE",
        `Kode promo diskon "${input.code}" sudah digunakan.`,
      );
    }

    const prod = await tx.product.findFirst({
      where: { id: input.productId, apotekId: ctx.apotek.id, deletedAt: null },
      include: { packagingUnits: true },
    });
    if (!prod) {
      throw new AppError(400, "INVALID_PRODUCT", "Produk promo tidak ditemukan.");
    }
    if (
      input.packagingUnitId &&
      !prod.packagingUnits.some((u) => u.id === input.packagingUnitId)
    ) {
      throw new AppError(
        400,
        "INVALID_PACKAGING_UNIT",
        "Satuan kemasan promo tidak cocok dengan produk.",
      );
    }

    const created = await tx.productPromoDiscount.create({
      data: {
        apotekId: ctx.apotek.id,
        code: input.code,
        name: input.name,
        productId: prod.id,
        packagingUnitId: input.packagingUnitId ?? null,
        discountType: input.discountType,
        discountValue: roundMoney(D(input.discountValue)),
        minQty: roundQty(D(input.minQty)),
        startsAt: new Date(`${input.startsAt}T00:00:00+07:00`),
        endsAt: new Date(`${input.endsAt}T23:59:59.999+07:00`),
        quota: input.quota ?? null,
        isActive: input.isActive,
        notes: input.notes ?? null,
      },
      select: { id: true },
    });
    return created.id;
  });

  const rows = await listProductPromos(ctx);
  return rows.find((r) => r.id === createdId)!;
}

export async function toggleProductPromo(
  ctx: ApotekContext,
  id: string,
  isActive: boolean,
): Promise<ProductPromoDto> {
  const existing = await prisma.productPromoDiscount.findFirst({
    where: { id, apotekId: ctx.apotek.id },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError(404, "PROMO_NOT_FOUND", "Promo diskon produk tidak ditemukan.");
  }

  await prisma.productPromoDiscount.update({
    where: { id },
    data: { isActive },
  });

  const rows = await listProductPromos(ctx);
  return rows.find((r) => r.id === id)!;
}
