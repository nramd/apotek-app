import "server-only";
import {
  ContactType,
  DrugClassification,
  PrescriptionFileHandlingStatus,
  PrescriptionHandlingStatus,
} from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D, roundMoney, roundQty } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { resolveSellTierPrice } from "@/lib/selling-pricing";
import type {
  ConcoctionTemplateInput,
  PrescriptionInput,
} from "@/lib/validation/prescription";
import type {
  ConcoctionTemplateDto,
  PrescriptionDetail,
} from "@/server/prescriptions/dto";
import {
  getPrescriptionDetail,
  listConcoctionTemplates,
} from "@/server/prescriptions/queries";
import { nextSequence } from "@/server/sequence";

const SIPNAP_SET = new Set<DrugClassification>([
  DrugClassification.NARKOTIKA,
  DrugClassification.PSIKOTROPIKA,
]);

/**
 * Membuat template racikan master tanpa mengurangi stok gudang.
 */
export async function createConcoctionTemplate(
  ctx: ApotekContext,
  input: ConcoctionTemplateInput,
): Promise<ConcoctionTemplateDto> {
  const productIds = [...new Set(input.ingredients.map((i) => i.productId))];
  const products = await prisma.product.findMany({
    where: {
      apotekId: ctx.apotek.id,
      id: { in: productIds },
      deletedAt: null,
    },
    include: { packagingUnits: true },
  });
  const productMap = new Map(products.map((p) => [p.id, p]));

  for (const ing of input.ingredients) {
    const product = productMap.get(ing.productId);
    if (!product) {
      throw new AppError(400, "INVALID_PRODUCT", "Produk bahan racikan tidak valid.");
    }
    const unit = product.packagingUnits.find((u) => u.id === ing.packagingUnitId);
    if (!unit) {
      throw new AppError(
        400,
        "INVALID_PACKAGING_UNIT",
        `Satuan untuk bahan "${product.name}" tidak valid.`,
      );
    }
  }

  const created = await prisma.concoctionTemplate.create({
    data: {
      apotekId: ctx.apotek.id,
      name: input.name,
      notes: input.notes ?? null,
      outputPackagingKey: input.outputPackagingKey,
      outputPackagingName: input.outputPackagingName,
      ingredients: {
        create: input.ingredients.map((ing) => ({
          productId: ing.productId,
          packagingUnitId: ing.packagingUnitId,
          qty: roundQty(D(ing.qty)),
          notes: ing.notes ?? null,
        })),
      },
    },
    select: { id: true },
  });

  const all = await listConcoctionTemplates(ctx);
  return all.find((t) => t.id === created.id)!;
}

export async function softDeleteConcoctionTemplate(
  ctx: ApotekContext,
  id: string,
): Promise<void> {
  const existing = await prisma.concoctionTemplate.findFirst({
    where: { id, apotekId: ctx.apotek.id, deletedAt: null },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError(404, "TEMPLATE_NOT_FOUND", "Template racikan tidak ditemukan.");
  }
  await prisma.concoctionTemplate.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
}

/**
 * Membuat draft resep berstatus OPEN tanpa mengurangi stok.
 * Pemotongan stok hanya dilakukan satu kali saat checkout di POS (/api/selling).
 */
export async function createPrescription(
  ctx: ApotekContext,
  input: PrescriptionInput,
): Promise<PrescriptionDetail> {
  const yymmdd = input.prescriptionDate.replace(/-/g, "").slice(2);

  const createdId = await prisma.$transaction(async (tx) => {
    const [customer, physician] = await Promise.all([
      tx.contact.findFirst({
        where: {
          id: input.customerId,
          apotekId: ctx.apotek.id,
          contactType: ContactType.CUSTOMER,
          deletedAt: null,
        },
        include: { customerProfile: true },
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
    ]);

    if (!customer) {
      throw new AppError(400, "INVALID_CUSTOMER", "Data pasien tidak valid.");
    }
    if (!physician) {
      throw new AppError(400, "INVALID_PHYSICIAN", "Data dokter tidak valid.");
    }

    const allProductIds = [
      ...input.items.map((i) => i.productId),
      ...input.concoctions.flatMap((c) => c.components.map((comp) => comp.productId)),
    ];
    const products = await tx.product.findMany({
      where: {
        apotekId: ctx.apotek.id,
        id: { in: [...new Set(allProductIds)] },
        deletedAt: null,
      },
      include: {
        packagingUnits: true,
        priceSellTiers: true,
      },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    let requiresSipnap = false;
    const validateItemAndResolvePrice = (
      productId: string,
      packagingUnitId: string,
      qtyStr: string,
      notes: string | null | undefined,
    ) => {
      const product = productMap.get(productId);
      if (!product) {
        throw new AppError(400, "INVALID_PRODUCT", "Produk resep tidak ditemukan.");
      }
      if (!product.allowedToSell) {
        throw new AppError(
          409,
          "PRODUCT_NOT_FOR_SALE",
          `Produk "${product.name}" tidak aktif untuk dijual.`,
        );
      }
      if (SIPNAP_SET.has(product.drugClassification)) {
        requiresSipnap = true;
      }

      const unit = product.packagingUnits.find((u) => u.id === packagingUnitId);
      if (!unit) {
        throw new AppError(
          400,
          "INVALID_PACKAGING_UNIT",
          `Satuan produk "${product.name}" tidak valid.`,
        );
      }

      const qty = roundQty(D(qtyStr));
      const resolved = resolveSellTierPrice({
        priceSellType: product.priceSellType,
        unit,
        allUnits: product.packagingUnits,
        tiers: product.priceSellTiers,
        qty,
        membershipCode: customer.customerProfile?.membershipCode ?? null,
      });

      const subtotal = roundMoney(resolved.priceSellPerPackage.mul(qty));
      return {
        productId: product.id,
        packagingUnitId: unit.id,
        qty,
        priceSell: resolved.priceSellBase,
        priceSellPerPackage: resolved.priceSellPerPackage,
        subtotal,
        notes: notes ?? null,
      };
    };

    const preparedItems = input.items.map((item) =>
      validateItemAndResolvePrice(
        item.productId,
        item.packagingUnitId,
        item.qty,
        item.notes,
      ),
    );

    const preparedConcoctions = input.concoctions.map((conc) => {
      const components = conc.components.map((comp) =>
        validateItemAndResolvePrice(
          comp.productId,
          comp.packagingUnitId,
          comp.qty,
          comp.notes,
        ),
      );
      const concTotal = components.reduce(
        (acc, c) => roundMoney(acc.add(c.subtotal)),
        D(0),
      );
      return {
        templateId: conc.templateId ?? null,
        name: conc.name,
        notes: conc.notes ?? null,
        qty: roundQty(D(conc.qty)),
        packagingUnitLabel: conc.packagingUnitLabel,
        grandTotal: concTotal,
        components,
      };
    });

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
          "Resep memuat Narkotika/Psikotropika: Nama & alamat Pasien serta nama, alamat, & No. SIP Dokter wajib lengkap.",
        );
      }
    }

    const itemsTotal = preparedItems.reduce(
      (acc, i) => roundMoney(acc.add(i.subtotal)),
      D(0),
    );
    const concoctionsTotal = preparedConcoctions.reduce(
      (acc, c) => roundMoney(acc.add(c.grandTotal)),
      D(0),
    );

    const priceEmbalase = roundMoney(D(input.priceEmbalase));
    const priceService = roundMoney(D(input.priceService));
    const priceShipping = roundMoney(D(input.priceShipping));
    const priceDiscount = roundMoney(D(input.priceDiscount));

    const grandTotal = roundMoney(
      itemsTotal
        .add(concoctionsTotal)
        .add(priceEmbalase)
        .add(priceService)
        .add(priceShipping)
        .sub(priceDiscount),
    );

    if (grandTotal.lt(0)) {
      throw new AppError(
        400,
        "INVALID_GRAND_TOTAL",
        "Total nilai resep tidak boleh negatif.",
      );
    }

    const seq = await nextSequence(tx, ctx.apotek.id, `RX-${yymmdd}`);
    const prescriptionCode = `RXB-${yymmdd}-${String(seq).padStart(3, "0")}`;

    const rx = await tx.prescription.create({
      data: {
        apotekId: ctx.apotek.id,
        prescriptionCode,
        prescriptionDate: new Date(`${input.prescriptionDate}T00:00:00.000Z`),
        name: input.name,
        handlingStatus: PrescriptionHandlingStatus.OPEN,
        customerId: customer.id,
        physicianId: physician.id,
        priceEmbalase,
        priceService,
        priceShipping,
        priceDiscount,
        grandTotal,
        notes: input.notes ?? null,
        createdByUserId: ctx.userId,
        items: {
          create: preparedItems,
        },
        concoctions: {
          create: preparedConcoctions.map((conc) => ({
            templateId: conc.templateId,
            name: conc.name,
            notes: conc.notes,
            qty: conc.qty,
            packagingUnitLabel: conc.packagingUnitLabel,
            grandTotal: conc.grandTotal,
            components: {
              create: conc.components,
            },
          })),
        },
      },
      select: { id: true },
    });

    return rx.id;
  });

  return getPrescriptionDetail(ctx, createdId);
}

export async function cancelPrescription(
  ctx: ApotekContext,
  id: string,
): Promise<PrescriptionDetail> {
  await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<
      {
        id: string;
        handlingStatus: PrescriptionHandlingStatus;
        prescriptionFileId: string | null;
      }[]
    >`
      SELECT "id", "handlingStatus", "prescriptionFileId"
      FROM "Prescription"
      WHERE "id" = ${id} AND "apotekId" = ${ctx.apotek.id}
      FOR UPDATE
    `;

    const rx = locked[0];
    if (!rx) {
      throw new AppError(404, "PRESCRIPTION_NOT_FOUND", "Resep tidak ditemukan.");
    }

    if (rx.handlingStatus !== PrescriptionHandlingStatus.OPEN) {
      throw new AppError(
        409,
        "PRESCRIPTION_LOCKED",
        "Hanya resep berstatus OPEN yang dapat dibatalkan.",
      );
    }

    await tx.prescription.update({
      where: { id },
      data: { handlingStatus: PrescriptionHandlingStatus.CANCELLED },
    });

    if (rx.prescriptionFileId) {
      await tx.$queryRaw`
        SELECT "id" FROM "PrescriptionFile"
        WHERE "id" = ${rx.prescriptionFileId} AND "apotekId" = ${ctx.apotek.id}
        FOR UPDATE
      `;

      const [rxFile, rxItems] = await Promise.all([
        tx.prescriptionFile.findUniqueOrThrow({
          where: { id: rx.prescriptionFileId },
          include: { items: true },
        }),
        tx.prescriptionItem.findMany({
          where: { prescriptionId: id },
          select: { productId: true, packagingUnitId: true, qty: true },
        }),
      ]);

      const updatedRedeemedMap = new Map<string, ReturnType<typeof D>>();
      for (const fItem of rxFile.items) {
        updatedRedeemedMap.set(fItem.id, D(fItem.redeemedQty));
      }

      for (const rItem of rxItems) {
        const match = rxFile.items.find(
          (fi) =>
            fi.productId === rItem.productId &&
            fi.packagingUnitId === rItem.packagingUnitId,
        );
        if (match) {
          const prev = updatedRedeemedMap.get(match.id) ?? D(0);
          const next = prev.sub(D(rItem.qty));
          const clamped = next.lt(0) ? D(0) : roundQty(next);
          updatedRedeemedMap.set(match.id, clamped);
          await tx.prescriptionFileItem.update({
            where: { id: match.id },
            data: { redeemedQty: clamped },
          });
        }
      }

      const anyRedeemed = rxFile.items.some((fi) =>
        (updatedRedeemedMap.get(fi.id) ?? D(0)).gt(0),
      );
      const allRedeemed =
        rxFile.items.length > 0 &&
        rxFile.items.every((fi) =>
          (updatedRedeemedMap.get(fi.id) ?? D(0)).gte(
            D(fi.qty).mul(rxFile.iterRx),
          ),
        );

      const nextStatus = allRedeemed
        ? PrescriptionFileHandlingStatus.FULLY_REDEEMED
        : anyRedeemed
          ? PrescriptionFileHandlingStatus.PARTIALLY_REDEEMED
          : PrescriptionFileHandlingStatus.NOT_YET_REDEEMED;

      await tx.prescriptionFile.update({
        where: { id: rxFile.id },
        data: {
          handlingStatus: nextStatus,
          isPartiallyRedeemed: anyRedeemed && !allRedeemed,
        },
      });
    }
  });

  return getPrescriptionDetail(ctx, id);
}
