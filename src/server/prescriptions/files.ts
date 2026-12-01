import "server-only";
import {
  ContactType,
  DrugClassification,
  PrescriptionFileHandlingStatus,
  PrescriptionHandlingStatus,
  Prisma,
} from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D, roundMoney, roundQty } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { resolveSellTierPrice } from "@/lib/selling-pricing";
import type {
  PrescriptionFileInput,
  RedeemPrescriptionFileInput,
} from "@/lib/validation/prescription";
import type {
  PrescriptionDetail,
  PrescriptionFileDetail,
  PrescriptionFileListItem,
} from "@/server/prescriptions/dto";
import { getPrescriptionDetail } from "@/server/prescriptions/queries";
import { nextSequence } from "@/server/sequence";

const SIPNAP_SET = new Set<DrugClassification>([
  DrugClassification.NARKOTIKA,
  DrugClassification.PSIKOTROPIKA,
]);

function computeCopyStatusLabel(
  redeemedQty: Prisma.Decimal,
  maxQty: Prisma.Decimal,
): string {
  if (redeemedQty.lte(0)) return "nedet";
  if (redeemedQty.gte(maxQty)) return "det orig";
  return `det ${redeemedQty.toDecimalPlaces(2).toString()}`;
}

export async function listPrescriptionFiles(
  ctx: ApotekContext,
  filters?: { q?: string; status?: PrescriptionFileHandlingStatus },
): Promise<PrescriptionFileListItem[]> {
  const rows = await prisma.prescriptionFile.findMany({
    where: {
      apotekId: ctx.apotek.id,
      ...(filters?.status ? { handlingStatus: filters.status } : {}),
      ...(filters?.q
        ? {
            OR: [
              { prescriptionCode: { contains: filters.q, mode: "insensitive" } },
              { customer: { is: { name: { contains: filters.q, mode: "insensitive" } } } },
              { physician: { is: { name: { contains: filters.q, mode: "insensitive" } } } },
            ],
          }
        : {}),
    },
    orderBy: [{ prescriptionDate: "desc" }, { createdAt: "desc" }],
    take: 100,
    include: {
      customer: { select: { name: true } },
      physician: { select: { name: true } },
      items: {
        include: { product: { select: { drugClassification: true } } },
      },
      _count: { select: { prescriptions: true } },
    },
  });

  return rows.map((f) => ({
    id: f.id,
    prescriptionCode: f.prescriptionCode,
    prescriptionDate: f.prescriptionDate.toISOString().slice(0, 10),
    rxCategory: f.rxCategory,
    inputType: f.inputType,
    iterRx: f.iterRx,
    handlingStatus: f.handlingStatus,
    isPartiallyRedeemed: f.isPartiallyRedeemed,
    customerName: f.customer.name,
    physicianName: f.physician.name,
    itemCount: f.items.length,
    prescriptionCount: f._count.prescriptions,
    hasSipnap: f.items.some((i) => SIPNAP_SET.has(i.product.drugClassification)),
  }));
}

export async function getPrescriptionFileDetail(
  ctx: ApotekContext,
  id: string,
): Promise<PrescriptionFileDetail> {
  const f = await prisma.prescriptionFile.findFirst({
    where: { id, apotekId: ctx.apotek.id },
    include: {
      customer: { select: { name: true, address: true } },
      physician: {
        select: {
          name: true,
          address: true,
          physicianProfile: { select: { sip: true } },
        },
      },
      items: {
        orderBy: { id: "asc" },
        include: {
          product: { select: { name: true, drugClassification: true } },
          packagingUnit: { select: { label: true } },
        },
      },
      prescriptions: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          prescriptionCode: true,
          prescriptionDate: true,
          handlingStatus: true,
          grandTotal: true,
        },
      },
    },
  });

  if (!f) {
    throw new AppError(404, "PRESCRIPTION_FILE_NOT_FOUND", "Berkas resep tidak ditemukan.");
  }

  return {
    id: f.id,
    prescriptionCode: f.prescriptionCode,
    prescriptionDate: f.prescriptionDate.toISOString().slice(0, 10),
    rxCategory: f.rxCategory,
    inputType: f.inputType,
    iterRx: f.iterRx,
    handlingStatus: f.handlingStatus,
    isPartiallyRedeemed: f.isPartiallyRedeemed,
    customerId: f.customerId,
    customerName: f.customer.name,
    customerAddress: f.customer.address,
    physicianId: f.physicianId,
    physicianName: f.physician.name,
    physicianAddress: f.physician.address,
    physicianSip: f.physician.physicianProfile?.sip ?? "-",
    pharmacistName: f.pharmacistName,
    pharmacistSipa: f.pharmacistSipa,
    pharmacistStraNumber: f.pharmacistStraNumber,
    notes: f.notes,
    hasSipnap: f.items.some((i) => SIPNAP_SET.has(i.product.drugClassification)),
    items: f.items.map((it) => {
      const maxQty = roundQty(D(it.qty).mul(f.iterRx));
      const redeemed = D(it.redeemedQty);
      const remaining = Prisma.Decimal.max(D(0), roundQty(maxQty.sub(redeemed)));
      return {
        id: it.id,
        productId: it.productId,
        productName: it.product.name,
        drugClassification: it.product.drugClassification,
        packagingUnitId: it.packagingUnitId,
        packagingUnitLabel: it.packagingUnit.label,
        qty: it.qty.toFixed(4),
        maxQty: maxQty.toFixed(4),
        redeemedQty: redeemed.toFixed(4),
        remainingQty: remaining.toFixed(4),
        copyStatusLabel: computeCopyStatusLabel(redeemed, maxQty),
        text: it.text,
        notes: it.notes,
      };
    }),
    prescriptions: f.prescriptions.map((rx) => ({
      id: rx.id,
      prescriptionCode: rx.prescriptionCode,
      prescriptionDate: rx.prescriptionDate.toISOString().slice(0, 10),
      handlingStatus: rx.handlingStatus,
      grandTotal: rx.grandTotal.toFixed(2),
    })),
  };
}

export async function createPrescriptionFile(
  ctx: ApotekContext,
  input: PrescriptionFileInput,
): Promise<PrescriptionFileDetail> {
  const yymmdd = input.prescriptionDate.replace(/-/g, "").slice(2);

  const fileId = await prisma.$transaction(async (tx) => {
    const [customer, physician, profile] = await Promise.all([
      tx.contact.findFirst({
        where: {
          id: input.customerId,
          apotekId: ctx.apotek.id,
          contactType: ContactType.CUSTOMER,
          deletedAt: null,
        },
        select: { id: true, name: true, address: true },
      }),
      tx.contact.findFirst({
        where: {
          id: input.physicianId,
          apotekId: ctx.apotek.id,
          contactType: ContactType.PHYSICIAN,
          deletedAt: null,
        },
        include: { physicianProfile: true },
      }),
      tx.apotekProfile.findUnique({
        where: { apotekId: ctx.apotek.id },
        select: {
          apjName: true,
          apjPhone: true,
          email: true,
          apjSipaNumber: true,
          apjStraNumber: true,
        },
      }),
    ]);

    if (!customer) {
      throw new AppError(400, "INVALID_CUSTOMER", "Data pasien tidak valid.");
    }
    if (!physician) {
      throw new AppError(400, "INVALID_PHYSICIAN", "Data dokter tidak valid.");
    }

    const productIds = [...new Set(input.items.map((i) => i.productId))];
    const products = await tx.product.findMany({
      where: { id: { in: productIds }, apotekId: ctx.apotek.id, deletedAt: null },
      include: { packagingUnits: true },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    let requiresSipnap = false;
    let hasNarkotika = false;

    const preparedItems = input.items.map((raw) => {
      const prod = productMap.get(raw.productId);
      if (!prod) {
        throw new AppError(400, "INVALID_PRODUCT", "Produk berkas resep tidak ditemukan.");
      }
      if (!prod.allowedToSell) {
        throw new AppError(
          409,
          "PRODUCT_NOT_FOR_SALE",
          `Produk "${prod.name}" tidak aktif untuk dijual.`,
        );
      }
      if (SIPNAP_SET.has(prod.drugClassification)) {
        requiresSipnap = true;
      }
      if (prod.drugClassification === DrugClassification.NARKOTIKA) {
        hasNarkotika = true;
      }

      const unit = prod.packagingUnits.find((u) => u.id === raw.packagingUnitId);
      if (!unit) {
        throw new AppError(
          400,
          "INVALID_PACKAGING_UNIT",
          `Satuan untuk "${prod.name}" tidak valid.`,
        );
      }

      return {
        productId: prod.id,
        packagingUnitId: unit.id,
        qty: roundQty(D(raw.qty)),
        redeemedQty: D(0),
        iter: input.iterRx,
        text: raw.text ?? null,
        notes: raw.notes ?? null,
      };
    });

    if (hasNarkotika && input.iterRx > 1) {
      throw new AppError(
        400,
        "NARKOTIKA_NO_ITER",
        "Resep obat golongan Narkotika tidak diperbolehkan memiliki pengulangan (iter > 1).",
      );
    }

    if (requiresSipnap) {
      const customerOk = Boolean(customer.name.trim() && customer.address?.trim());
      const physicianOk = Boolean(
        physician.name.trim() &&
          physician.address?.trim() &&
          physician.physicianProfile?.sip?.trim(),
      );
      if (!customerOk || !physicianOk) {
        throw new AppError(
          400,
          "SIPNAP_INCOMPLETE",
          "Berkas resep memuat Narkotika/Psikotropika: Nama & alamat Pasien serta nama, alamat, & No. SIP Dokter wajib lengkap.",
        );
      }
    }

    const seq = await nextSequence(tx, ctx.apotek.id, `RFL-${yymmdd}`);
    const prescriptionCode = `RFL-${yymmdd}-${String(seq).padStart(3, "0")}`;

    const created = await tx.prescriptionFile.create({
      data: {
        apotekId: ctx.apotek.id,
        prescriptionCode,
        prescriptionDate: new Date(`${input.prescriptionDate}T00:00:00.000Z`),
        rxCategory: input.rxCategory,
        inputType: input.inputType,
        iterRx: input.iterRx,
        handlingStatus: PrescriptionFileHandlingStatus.NOT_YET_REDEEMED,
        isPartiallyRedeemed: false,
        customerId: customer.id,
        physicianId: physician.id,
        pharmacistName: profile?.apjName ?? null,
        pharmacistPhone: profile?.apjPhone ?? null,
        pharmacistEmail: profile?.email ?? null,
        pharmacistSipa: profile?.apjSipaNumber ?? null,
        pharmacistStraNumber: profile?.apjStraNumber ?? null,
        notes: input.notes ?? null,
        createdByUserId: ctx.userId,
        items: { create: preparedItems },
      },
      select: { id: true },
    });

    return created.id;
  });

  return getPrescriptionFileDetail(ctx, fileId);
}

export async function redeemPrescriptionFile(
  ctx: ApotekContext,
  fileId: string,
  input: RedeemPrescriptionFileInput,
): Promise<PrescriptionDetail> {
  const yymmdd = input.prescriptionDate.replace(/-/g, "").slice(2);

  const rxId = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: string; iterRx: number }[]>`
      SELECT "id", "iterRx"
      FROM "PrescriptionFile"
      WHERE "id" = ${fileId} AND "apotekId" = ${ctx.apotek.id}
      FOR UPDATE
    `;

    if (!locked[0]) {
      throw new AppError(404, "PRESCRIPTION_FILE_NOT_FOUND", "Berkas resep tidak ditemukan.");
    }

    const rxFile = await tx.prescriptionFile.findUniqueOrThrow({
      where: { id: fileId },
      include: {
        customer: { include: { customerProfile: true } },
        items: {
          include: {
            product: {
              include: {
                packagingUnits: true,
                priceSellTiers: true,
              },
            },
            packagingUnit: true,
          },
        },
      },
    });

    const itemMap = new Map(rxFile.items.map((it) => [it.id, it]));
    const membershipCode = rxFile.customer.customerProfile?.membershipCode ?? null;

    // Agregasi jika prescriptionFileItemId muncul lebih dari sekali
    const reqAgg = new Map<string, Prisma.Decimal>();
    for (const raw of input.items) {
      const prev = reqAgg.get(raw.prescriptionFileItemId) ?? D(0);
      reqAgg.set(raw.prescriptionFileItemId, roundQty(prev.add(D(raw.qty))));
    }

    const preparedRxItems: {
      productId: string;
      packagingUnitId: string;
      qty: Prisma.Decimal;
      priceSell: Prisma.Decimal;
      priceSellPerPackage: Prisma.Decimal;
      subtotal: Prisma.Decimal;
      notes: string | null;
      fileItemId: string;
      nextRedeemed: Prisma.Decimal;
    }[] = [];

    for (const [fItemId, redeemQty] of reqAgg.entries()) {
      const fItem = itemMap.get(fItemId);
      if (!fItem) {
        throw new AppError(
          400,
          "INVALID_FILE_ITEM",
          "Item berkas resep tidak ditemukan pada berkas ini.",
        );
      }

      const maxAllowed = roundQty(D(fItem.qty).mul(rxFile.iterRx));
      const remaining = roundQty(maxAllowed.sub(D(fItem.redeemedQty)));

      if (redeemQty.gt(remaining)) {
        throw new AppError(
          409,
          "ITER_QUOTA_EXCEEDED",
          `Qty tebus "${fItem.product.name}" (${redeemQty.toFixed(2)}) melebihi sisa kuota iter (${remaining.toFixed(2)}).`,
        );
      }

      const resolved = resolveSellTierPrice({
        priceSellType: fItem.product.priceSellType,
        unit: fItem.packagingUnit,
        allUnits: fItem.product.packagingUnits,
        tiers: fItem.product.priceSellTiers,
        qty: redeemQty,
        membershipCode,
      });

      const subtotal = roundMoney(resolved.priceSellPerPackage.mul(redeemQty));
      preparedRxItems.push({
        productId: fItem.productId,
        packagingUnitId: fItem.packagingUnitId,
        qty: redeemQty,
        priceSell: resolved.priceSellBase,
        priceSellPerPackage: resolved.priceSellPerPackage,
        subtotal,
        notes: fItem.text ?? fItem.notes ?? null,
        fileItemId: fItem.id,
        nextRedeemed: roundQty(D(fItem.redeemedQty).add(redeemQty)),
      });
    }

    const itemsTotal = preparedRxItems.reduce(
      (acc, i) => roundMoney(acc.add(i.subtotal)),
      D(0),
    );
    const priceEmbalase = roundMoney(D(input.priceEmbalase));
    const priceService = roundMoney(D(input.priceService));
    const priceShipping = roundMoney(D(input.priceShipping));
    const priceDiscount = roundMoney(D(input.priceDiscount));

    const grandTotal = roundMoney(
      itemsTotal
        .add(priceEmbalase)
        .add(priceService)
        .add(priceShipping)
        .sub(priceDiscount),
    );
    if (grandTotal.lt(0)) {
      throw new AppError(400, "INVALID_GRAND_TOTAL", "Total penebusan resep tidak boleh negatif.");
    }

    // Update kuota tertebus per item berkas resep
    const nextMap = new Map(preparedRxItems.map((p) => [p.fileItemId, p.nextRedeemed]));
    for (const p of preparedRxItems) {
      await tx.prescriptionFileItem.update({
        where: { id: p.fileItemId },
        data: { redeemedQty: p.nextRedeemed },
      });
    }

    const allRedeemed = rxFile.items.every((it) => {
      const redeemed = nextMap.get(it.id) ?? D(it.redeemedQty);
      return redeemed.gte(D(it.qty).mul(rxFile.iterRx));
    });

    await tx.prescriptionFile.update({
      where: { id: rxFile.id },
      data: {
        handlingStatus: allRedeemed
          ? PrescriptionFileHandlingStatus.FULLY_REDEEMED
          : PrescriptionFileHandlingStatus.PARTIALLY_REDEEMED,
        isPartiallyRedeemed: !allRedeemed,
      },
    });

    const seq = await nextSequence(tx, ctx.apotek.id, `RX-${yymmdd}`);
    const prescriptionCode = `RXB-${yymmdd}-${String(seq).padStart(3, "0")}`;

    const createdRx = await tx.prescription.create({
      data: {
        apotekId: ctx.apotek.id,
        prescriptionFileId: rxFile.id,
        prescriptionCode,
        prescriptionDate: new Date(`${input.prescriptionDate}T00:00:00.000Z`),
        name: `Penebusan ${rxFile.prescriptionCode}`,
        handlingStatus: PrescriptionHandlingStatus.OPEN,
        isPartiallyRedeemed: !allRedeemed,
        customerId: rxFile.customerId,
        physicianId: rxFile.physicianId,
        priceEmbalase,
        priceService,
        priceShipping,
        priceDiscount,
        grandTotal,
        notes: input.notes ?? rxFile.notes,
        createdByUserId: ctx.userId,
        items: {
          create: preparedRxItems.map((p) => ({
            productId: p.productId,
            packagingUnitId: p.packagingUnitId,
            qty: p.qty,
            priceSell: p.priceSell,
            priceSellPerPackage: p.priceSellPerPackage,
            subtotal: p.subtotal,
            notes: p.notes,
          })),
        },
      },
      select: { id: true },
    });

    return createdRx.id;
  });

  return getPrescriptionDetail(ctx, rxId);
}
