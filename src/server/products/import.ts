import "server-only";
import {
  DrugClassification,
  PriceChannel,
  PriceSellType,
  SalesCommissionType,
  StockMutationType,
} from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type { ProductImportBatchInput } from "@/lib/validation/product-import";

export type ProductImportBatchResult = {
  totalRows: number;
  importedCount: number;
  skippedCount: number;
  initialLotsCreated: number;
  importedProductIds: string[];
  skipped: Array<{ lineNumber: number; name: string; reason: string }>;
};

const PRESCRIPTION_REQUIRED_SET = new Set<DrugClassification>([
  DrugClassification.KERAS,
  DrugClassification.PSIKOTROPIKA,
  DrugClassification.NARKOTIKA,
]);

export async function importProductsBatch(
  ctx: ApotekContext,
  input: ProductImportBatchInput,
): Promise<ProductImportBatchResult> {
  const targetWarehouseId = input.warehouseId ?? ctx.warehouse.id;

  const warehouse = await prisma.warehouse.findFirst({
    where: {
      id: targetWarehouseId,
      apotekId: ctx.apotek.id,
      isActive: true,
    },
    select: { id: true },
  });

  if (!warehouse) {
    throw new AppError(
      400,
      "INVALID_WAREHOUSE",
      "Gudang tujuan saldo awal tidak valid untuk apotek ini.",
    );
  }

  return prisma.$transaction(
    async (tx) => {
      const now = new Date();
      const defaultExpireDate = new Date(now);
      defaultExpireDate.setUTCFullYear(defaultExpireDate.getUTCFullYear() + 2);

      const existingCategories = await tx.category.findMany({
        where: { apotekId: ctx.apotek.id },
        select: { id: true, name: true },
      });
      const categoryByLowerName = new Map(
        existingCategories.map((c) => [c.name.toLowerCase(), c.id]),
      );

      const existingUnits = await tx.unitCatalog.findMany({
        where: { apotekId: ctx.apotek.id },
        select: { id: true, code: true, label: true },
      });
      const unitByCode = new Map(
        existingUnits.map((u) => [u.code.toLowerCase(), u]),
      );
      const unitByLabel = new Map(
        existingUnits.map((u) => [u.label.toLowerCase(), u]),
      );

      const existingSkus = new Set(
        (
          await tx.product.findMany({
            where: { apotekId: ctx.apotek.id, sku: { not: null } },
            select: { sku: true },
          })
        )
          .map((p) => p.sku?.toLowerCase() ?? "")
          .filter(Boolean),
      );

      let importedCount = 0;
      let initialLotsCreated = 0;
      const importedProductIds: string[] = [];
      const skipped: Array<{ lineNumber: number; name: string; reason: string }> =
        [];

      for (let i = 0; i < input.rows.length; i++) {
        const row = input.rows[i];
        const lineNo = row.lineNumber ?? i + 2;
        const skuKey = row.sku ? row.sku.toLowerCase() : null;

        if (skuKey && existingSkus.has(skuKey)) {
          if (input.skipDuplicateSku) {
            skipped.push({
              lineNumber: lineNo,
              name: row.name,
              reason: `SKU "${row.sku}" sudah ada`,
            });
            continue;
          }
          throw new AppError(
            409,
            "SKU_DUPLICATE",
            `Baris ${lineNo}: SKU "${row.sku}" sudah digunakan produk lain.`,
          );
        }

        // Pastikan kategori tersedia bila diisi
        let categoryId: string | null = null;
        if (row.categoryName) {
          const catKey = row.categoryName.toLowerCase();
          categoryId = categoryByLowerName.get(catKey) ?? null;
          if (!categoryId) {
            const createdCat = await tx.category.create({
              data: {
                apotekId: ctx.apotek.id,
                name: row.categoryName,
              },
              select: { id: true },
            });
            categoryId = createdCat.id;
            categoryByLowerName.set(catKey, categoryId);
          }
        }

        // Pastikan master satuan tersedia (cegah duplikat code/label)
        const existingUnit =
          unitByCode.get(row.unitCode.toLowerCase()) ??
          unitByLabel.get(row.unitLabel.toLowerCase());
        let resolvedUnitCode = existingUnit?.code ?? row.unitCode;
        let resolvedUnitLabel = existingUnit?.label ?? row.unitLabel;

        if (!existingUnit) {
          const createdUnit = await tx.unitCatalog.create({
            data: {
              apotekId: ctx.apotek.id,
              code: row.unitCode,
              label: row.unitLabel,
              isActive: true,
            },
            select: { id: true, code: true, label: true },
          });
          unitByCode.set(createdUnit.code.toLowerCase(), createdUnit);
          unitByLabel.set(createdUnit.label.toLowerCase(), createdUnit);
          resolvedUnitCode = createdUnit.code;
          resolvedUnitLabel = createdUnit.label;
        }

        const buyPrice = D(row.buyPrice);
        const sellPrice = D(row.sellPrice);
        const hetPrice = D(row.hetPrice);

        const product = await tx.product.create({
          data: {
            apotekId: ctx.apotek.id,
            name: row.name,
            productType: "Obat",
            sku: row.sku ?? null,
            barcode: row.barcode ?? null,
            drugClassification: row.drugClassification,
            isPrescriptionRequired: PRESCRIPTION_REQUIRED_SET.has(
              row.drugClassification,
            ),
            priceBuyRef: buyPrice,
            priceHet: hetPrice,
            priceSellType: PriceSellType.MANUAL,
            lastPriceSellUpdatedAt: now,
            salesCommissionType: SalesCommissionType.NONE,
            salesCommissionValue: D(0),
            stockMinimum: row.stockMinimum,
            stockMaximum: Math.max(row.stockMinimum * 3, 100),
            targetRestockPeriod: 30,
            allowedToSell: true,
            displayInCatalog: true,
          },
          select: { id: true },
        });

        if (skuKey) {
          existingSkus.add(skuKey);
        }

        if (categoryId) {
          await tx.productCategory.create({
            data: { productId: product.id, categoryId },
          });
        }

        const pkgUnit = await tx.packagingUnit.create({
          data: {
            productId: product.id,
            code: resolvedUnitCode,
            label: resolvedUnitLabel,
            isDefault: true,
            isBpomReportingUnit: true,
            dividend: D(1),
            divisor: D(1),
          },
          select: { id: true },
        });

        await tx.priceSellTier.create({
          data: {
            productId: product.id,
            packagingUnitId: pkgUnit.id,
            channel: PriceChannel.OFFLINE,
            value: sellPrice,
            minQty: 1,
          },
        });

        const initialQty = D(row.initialStock);
        if (initialQty.gt(0)) {
          const expireDate = row.expireDate
            ? new Date(`${row.expireDate}T00:00:00.000Z`)
            : defaultExpireDate;
          const batchCode = row.batchCode || `IMP-${now.toISOString().slice(0, 10)}`;

          const lot = await tx.stockLot.create({
            data: {
              apotekId: ctx.apotek.id,
              productId: product.id,
              warehouseId: warehouse.id,
              batchCode,
              expireDate,
              unitCost: buyPrice,
              qtyInitial: initialQty,
              qtyRemaining: initialQty,
              suppliedAt: now,
            },
            select: { id: true },
          });

          await tx.stockMutation.create({
            data: {
              apotekId: ctx.apotek.id,
              productId: product.id,
              warehouseId: warehouse.id,
              stockLotId: lot.id,
              mutationType: StockMutationType.MANUAL_ADJUSTMENT,
              qtyDelta: initialQty,
              unitCost: buyPrice,
              notes: `Saldo awal import CSV (${batchCode})`,
            },
          });

          initialLotsCreated++;
        }

        importedCount++;
        importedProductIds.push(product.id);
      }

      return {
        totalRows: input.rows.length,
        importedCount,
        skippedCount: skipped.length,
        initialLotsCreated,
        importedProductIds,
        skipped,
      };
    },
    { maxWait: 10_000, timeout: 30_000 },
  );
}
