import "server-only";
import { Prisma } from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type { ProductInput } from "@/lib/validation/product";
import type { ProductDetail } from "@/server/products/dto";
import { getProductDetail } from "@/server/products/queries";

async function assertTenantReferences(
  tx: Prisma.TransactionClient,
  apotekId: string,
  input: ProductInput,
) {
  if (input.rackLocationId) {
    const rack = await tx.rackLocation.findFirst({
      where: {
        id: input.rackLocationId,
        warehouse: { apotekId },
      },
      select: { id: true },
    });
    if (!rack) {
      throw new AppError(
        400,
        "INVALID_RACK",
        "Lokasi rak tidak valid untuk apotek ini.",
      );
    }
  }

  if (input.taxId) {
    const tax = await tx.tax.findFirst({
      where: {
        id: input.taxId,
        apotekId,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (!tax) {
      throw new AppError(400, "INVALID_TAX", "Master pajak tidak valid.");
    }
  }

  if (input.categoryIds.length > 0) {
    const categories = await tx.category.findMany({
      where: {
        apotekId,
        id: { in: input.categoryIds },
      },
      select: { id: true },
    });
    if (categories.length !== new Set(input.categoryIds).size) {
      throw new AppError(
        400,
        "INVALID_CATEGORY",
        "Satu atau lebih kategori tidak ditemukan pada apotek ini.",
      );
    }
  }
}

async function assertUniqueSkuAndBarcode(
  tx: Prisma.TransactionClient,
  apotekId: string,
  input: ProductInput,
  excludeProductId?: string,
) {
  if (input.sku) {
    const existingSku = await tx.product.findFirst({
      where: {
        apotekId,
        sku: input.sku,
        ...(excludeProductId ? { id: { not: excludeProductId } } : {}),
      },
      select: { id: true, deletedAt: true },
    });
    if (existingSku) {
      throw new AppError(
        409,
        "SKU_DUPLICATE",
        `SKU "${input.sku}" sudah digunakan oleh produk lain.`,
      );
    }
  }

  if (input.barcode && !input.ignoreBarcodeDuplicatedWarning) {
    const existingBarcode = await tx.product.findFirst({
      where: {
        apotekId,
        barcode: input.barcode,
        deletedAt: null,
        ...(excludeProductId ? { id: { not: excludeProductId } } : {}),
      },
      select: { id: true, name: true },
    });
    if (existingBarcode) {
      throw new AppError(
        409,
        "BARCODE_DUPLICATE",
        `Barcode "${input.barcode}" sudah terdaftar pada produk "${existingBarcode.name}". Konfirmasi untuk tetap menyimpan.`,
        { conflictingProductName: existingBarcode.name },
      );
    }
  }
}

export async function createProduct(
  ctx: ApotekContext,
  input: ProductInput,
): Promise<ProductDetail> {
  const createdId = await prisma.$transaction(async (tx) => {
    await assertTenantReferences(tx, ctx.apotek.id, input);
    await assertUniqueSkuAndBarcode(tx, ctx.apotek.id, input);

    const product = await tx.product.create({
      data: {
        apotekId: ctx.apotek.id,
        name: input.name,
        productType: input.productType,
        sku: input.sku ?? null,
        barcode: input.barcode ?? null,
        nie: input.nie ?? null,
        manufacturer: input.manufacturer ?? null,
        sediaan: input.sediaan ?? null,
        zatAktif: input.zatAktif ?? null,
        drugClassification: input.drugClassification,
        isPrescriptionRequired: input.isPrescriptionRequired,
        indication: input.indication ?? null,
        notes: input.notes ?? null,
        rackLocationId: input.rackLocationId,
        taxId: input.taxId,
        priceBuyRef: D(input.priceBuyRef),
        priceHet: D(input.priceHet),
        priceSellType: input.priceSellType,
        lastPriceSellUpdatedAt: new Date(),
        salesCommissionType: input.salesCommissionType,
        salesCommissionValue: D(input.salesCommissionValue),
        stockMinimum: input.stockMinimum,
        stockMaximum: input.stockMaximum,
        targetRestockPeriod: input.targetRestockPeriod,
        allowedToSell: input.allowedToSell,
        displayInCatalog: input.displayInCatalog,
      },
      select: { id: true },
    });

    if (input.categoryIds.length > 0) {
      await tx.productCategory.createMany({
        data: [...new Set(input.categoryIds)].map((categoryId) => ({
          productId: product.id,
          categoryId,
        })),
      });
    }

    const unitIdByCode = new Map<string, string>();
    for (const unit of input.packagingUnits) {
      const createdUnit = await tx.packagingUnit.create({
        data: {
          productId: product.id,
          code: unit.code,
          label: unit.label,
          isDefault: unit.isDefault,
          isBpomReportingUnit: unit.isBpomReportingUnit,
          dividend: D(unit.dividend),
          divisor: D(unit.divisor),
        },
        select: { id: true, code: true },
      });
      unitIdByCode.set(createdUnit.code.toLowerCase(), createdUnit.id);
    }

    await tx.priceSellTier.createMany({
      data: input.priceSellTiers.map((tier) => ({
        productId: product.id,
        packagingUnitId: unitIdByCode.get(tier.unitCode.toLowerCase()) ?? null,
        channel: tier.channel,
        value: D(tier.value),
        minQty: tier.minQty,
        membershipCode: tier.membershipCode ?? null,
        notes: tier.notes ?? null,
      })),
    });

    return product.id;
  });

  return getProductDetail(ctx, createdId);
}

export async function updateProduct(
  ctx: ApotekContext,
  id: string,
  input: ProductInput,
): Promise<ProductDetail> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.product.findFirst({
      where: {
        id,
        apotekId: ctx.apotek.id,
        deletedAt: null,
      },
      include: {
        packagingUnits: {
          include: {
            _count: {
              select: {
                saleItems: true,
                purchaseItems: true,
                purchaseBaseItems: true,
                concoctionIngredients: true,
                prescriptionFileItems: true,
                prescriptionItems: true,
                concoctionComponents: true,
              },
            },
          },
        },
        priceSellTiers: true,
        categories: true,
        _count: { select: { stockLots: true } },
      },
    });

    if (!existing) {
      throw new AppError(404, "PRODUCT_NOT_FOUND", "Produk tidak ditemukan.");
    }

    await assertTenantReferences(tx, ctx.apotek.id, input);
    await assertUniqueSkuAndBarcode(tx, ctx.apotek.id, input, id);

    // Jika produk sudah memiliki riwayat StockLot, satuan dasar tidak boleh diganti
    const hasStockLots = existing._count.stockLots > 0;
    const existingDefaultUnit = existing.packagingUnits.find((u) => u.isDefault);
    const incomingDefaultUnit = input.packagingUnits.find((u) => u.isDefault);

    if (hasStockLots && existingDefaultUnit && incomingDefaultUnit) {
      const sameUnit =
        incomingDefaultUnit.id === existingDefaultUnit.id ||
        (!incomingDefaultUnit.id &&
          incomingDefaultUnit.code.toLowerCase() ===
            existingDefaultUnit.code.toLowerCase());

      if (!sameUnit) {
        throw new AppError(
          409,
          "BASE_UNIT_LOCKED",
          `Satuan dasar "${existingDefaultUnit.label}" tidak dapat diganti karena produk sudah memiliki riwayat lot stok.`,
        );
      }
    }

    const incomingUnitIds = new Set(
      input.packagingUnits.map((u) => u.id).filter((uid): uid is string => Boolean(uid)),
    );
    const unitsToRemove = existing.packagingUnits.filter(
      (u) => !incomingUnitIds.has(u.id),
    );

    for (const unit of unitsToRemove) {
      const refCount =
        unit._count.saleItems +
        unit._count.purchaseItems +
        unit._count.purchaseBaseItems +
        unit._count.concoctionIngredients +
        unit._count.prescriptionFileItems +
        unit._count.prescriptionItems +
        unit._count.concoctionComponents;

      if (refCount > 0 || (unit.isDefault && hasStockLots)) {
        throw new AppError(
          409,
          "UNIT_IN_USE",
          `Satuan "${unit.label}" tidak dapat dihapus karena masih digunakan oleh transaksi atau stok.`,
        );
      }
    }

    if (unitsToRemove.length > 0) {
      await tx.packagingUnit.deleteMany({
        where: { id: { in: unitsToRemove.map((u) => u.id) } },
      });
    }

    const existingUnitMap = new Map(existing.packagingUnits.map((u) => [u.id, u]));
    const unitIdByCode = new Map<string, string>();

    for (const unit of input.packagingUnits) {
      if (unit.id && existingUnitMap.has(unit.id)) {
        const updated = await tx.packagingUnit.update({
          where: { id: unit.id },
          data: {
            code: unit.code,
            label: unit.label,
            isDefault: unit.isDefault,
            isBpomReportingUnit: unit.isBpomReportingUnit,
            dividend: D(unit.dividend),
            divisor: D(unit.divisor),
          },
          select: { id: true, code: true },
        });
        unitIdByCode.set(updated.code.toLowerCase(), updated.id);
      } else {
        const created = await tx.packagingUnit.create({
          data: {
            productId: id,
            code: unit.code,
            label: unit.label,
            isDefault: unit.isDefault,
            isBpomReportingUnit: unit.isBpomReportingUnit,
            dividend: D(unit.dividend),
            divisor: D(unit.divisor),
          },
          select: { id: true, code: true },
        });
        unitIdByCode.set(created.code.toLowerCase(), created.id);
      }
    }

    // Diff PriceSellTier by id
    const incomingTierIds = new Set(
      input.priceSellTiers.map((t) => t.id).filter((tid): tid is string => Boolean(tid)),
    );
    const tierIdsToRemove = existing.priceSellTiers
      .filter((t) => !incomingTierIds.has(t.id))
      .map((t) => t.id);

    if (tierIdsToRemove.length > 0) {
      await tx.priceSellTier.deleteMany({
        where: { id: { in: tierIdsToRemove } },
      });
    }

    const existingTierMap = new Map(existing.priceSellTiers.map((t) => [t.id, t]));
    let priceChanged = tierIdsToRemove.length > 0;

    for (const tier of input.priceSellTiers) {
      const packagingUnitId = unitIdByCode.get(tier.unitCode.toLowerCase()) ?? null;
      const tierData = {
        packagingUnitId,
        channel: tier.channel,
        value: D(tier.value),
        minQty: tier.minQty,
        membershipCode: tier.membershipCode ?? null,
        notes: tier.notes ?? null,
      };

      if (tier.id && existingTierMap.has(tier.id)) {
        const prev = existingTierMap.get(tier.id)!;
        if (!prev.value.eq(tierData.value) || prev.minQty !== tierData.minQty) {
          priceChanged = true;
        }
        await tx.priceSellTier.update({
          where: { id: tier.id },
          data: tierData,
        });
      } else {
        priceChanged = true;
        await tx.priceSellTier.create({
          data: {
            productId: id,
            ...tierData,
          },
        });
      }
    }

    // Sinkronisasi kategori produk
    const desiredCategoryIds = new Set(input.categoryIds);
    const existingCategoryIds = new Set(
      existing.categories.map((c) => c.categoryId),
    );
    const categoriesToRemove = [...existingCategoryIds].filter(
      (cid) => !desiredCategoryIds.has(cid),
    );
    const categoriesToAdd = [...desiredCategoryIds].filter(
      (cid) => !existingCategoryIds.has(cid),
    );

    if (categoriesToRemove.length > 0) {
      await tx.productCategory.deleteMany({
        where: {
          productId: id,
          categoryId: { in: categoriesToRemove },
        },
      });
    }

    if (categoriesToAdd.length > 0) {
      await tx.productCategory.createMany({
        data: categoriesToAdd.map((categoryId) => ({
          productId: id,
          categoryId,
        })),
      });
    }

    await tx.product.update({
      where: { id },
      data: {
        name: input.name,
        productType: input.productType,
        sku: input.sku ?? null,
        barcode: input.barcode ?? null,
        nie: input.nie ?? null,
        manufacturer: input.manufacturer ?? null,
        sediaan: input.sediaan ?? null,
        zatAktif: input.zatAktif ?? null,
        drugClassification: input.drugClassification,
        isPrescriptionRequired: input.isPrescriptionRequired,
        indication: input.indication ?? null,
        notes: input.notes ?? null,
        rackLocationId: input.rackLocationId,
        taxId: input.taxId,
        priceBuyRef: D(input.priceBuyRef),
        priceHet: D(input.priceHet),
        priceSellType: input.priceSellType,
        ...(priceChanged ? { lastPriceSellUpdatedAt: new Date() } : {}),
        salesCommissionType: input.salesCommissionType,
        salesCommissionValue: D(input.salesCommissionValue),
        stockMinimum: input.stockMinimum,
        stockMaximum: input.stockMaximum,
        targetRestockPeriod: input.targetRestockPeriod,
        allowedToSell: input.allowedToSell,
        displayInCatalog: input.displayInCatalog,
      },
    });
  });

  return getProductDetail(ctx, id);
}

export async function softDeleteProduct(
  ctx: ApotekContext,
  id: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const product = await tx.product.findFirst({
      where: {
        id,
        apotekId: ctx.apotek.id,
        deletedAt: null,
      },
      select: { id: true, name: true },
    });

    if (!product) {
      throw new AppError(404, "PRODUCT_NOT_FOUND", "Produk tidak ditemukan.");
    }

    const activeStock = await tx.stockLot.aggregate({
      where: {
        apotekId: ctx.apotek.id,
        productId: id,
        qtyRemaining: { gt: 0 },
      },
      _sum: { qtyRemaining: true },
    });

    if ((activeStock._sum.qtyRemaining ?? D(0)).gt(0)) {
      throw new AppError(
        409,
        "PRODUCT_HAS_STOCK",
        `Produk "${product.name}" masih memiliki sisa stok aktif dan tidak dapat dihapus.`,
      );
    }

    await tx.product.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        allowedToSell: false,
      },
    });
  });
}
