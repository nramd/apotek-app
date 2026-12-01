import "server-only";
import { PriceChannel, PurchaseOrderStatus } from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D, roundMoney } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type {
  BulkPriceUpdateInput,
  DefectaAutoPoInput,
} from "@/lib/validation/analytics";
import type { PurchaseOrderDetail } from "@/server/purchasing/dto";
import { createPurchaseOrder } from "@/server/purchasing/orders";

export async function bulkUpdateProductPrices(
  ctx: ApotekContext,
  input: BulkPriceUpdateInput,
): Promise<{
  updatedCount: number;
  items: { productId: string; packagingUnitId: string; newSellingPrice: string }[];
}> {
  return prisma.$transaction(async (tx) => {
    const productIds = [...new Set(input.items.map((i) => i.productId))];
    const products = await tx.product.findMany({
      where: {
        id: { in: productIds },
        apotekId: ctx.apotek.id,
        deletedAt: null,
      },
      include: { packagingUnits: true },
    });
    const prodMap = new Map(products.map((p) => [p.id, p]));

    const updatedItems: {
      productId: string;
      packagingUnitId: string;
      newSellingPrice: string;
    }[] = [];

    for (const item of input.items) {
      const prod = prodMap.get(item.productId);
      if (!prod) {
        throw new AppError(
          404,
          "PRODUCT_NOT_FOUND",
          `Produk ${item.productId} tidak ditemukan.`,
        );
      }
      const unit = prod.packagingUnits.find(
        (u) => u.id === item.packagingUnitId,
      );
      if (!unit) {
        throw new AppError(
          400,
          "INVALID_PACKAGING_UNIT",
          `Satuan untuk "${prod.name}" tidak valid.`,
        );
      }

      const nextPrice = roundMoney(D(item.newSellingPrice));

      if (item.updateBuyRef !== undefined) {
        await tx.product.update({
          where: { id: prod.id },
          data: { priceBuyRef: roundMoney(D(item.updateBuyRef)) },
        });
      }

      const existingTier = await tx.priceSellTier.findFirst({
        where: {
          productId: prod.id,
          packagingUnitId: unit.id,
          channel: PriceChannel.OFFLINE,
          minQty: null,
          OR: [{ membershipCode: null }, { membershipCode: "" }],
        },
        select: { id: true },
      });

      if (existingTier) {
        await tx.priceSellTier.update({
          where: { id: existingTier.id },
          data: { value: nextPrice },
        });
      } else {
        await tx.priceSellTier.create({
          data: {
            productId: prod.id,
            packagingUnitId: unit.id,
            channel: PriceChannel.OFFLINE,
            value: nextPrice,
            minQty: null,
            membershipCode: null,
            notes: "Update massal dari Analisis Harga",
          },
        });
      }

      updatedItems.push({
        productId: prod.id,
        packagingUnitId: unit.id,
        newSellingPrice: nextPrice.toFixed(2),
      });
    }

    return {
      updatedCount: updatedItems.length,
      items: updatedItems,
    };
  });
}

export async function createAutoPoFromDefecta(
  ctx: ApotekContext,
  input: DefectaAutoPoInput,
): Promise<PurchaseOrderDetail> {
  const todayWib = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  return createPurchaseOrder(ctx, {
    supplierId: input.supplierId,
    warehouseId: input.warehouseId,
    poType: input.poType,
    status: PurchaseOrderStatus.SENT,
    orderDate: todayWib,
    expectedDate: input.expectedDate ?? null,
    notes: input.notes ?? "Dibuat otomatis dari Analisis Defecta",
    items: input.items.map((it) => ({
      productId: it.productId,
      packagingUnitId: it.packagingUnitId,
      qtyOrdered: it.qtyOrdered,
      estimatedUnitPrice: it.estimatedUnitPrice,
    })),
  });
}
