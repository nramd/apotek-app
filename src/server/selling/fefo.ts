import "server-only";
import { Prisma, StockMutationType } from "@prisma/client";
import { AppError } from "@/lib/api/errors";
import { D, roundQty } from "@/lib/decimal";

export type FefoAllocationItem = {
  stockLotId: string;
  batchCode: string;
  expireDate: string;
  qtyTaken: Prisma.Decimal;
  unitCost: Prisma.Decimal;
};

export type FefoAllocationResult = {
  cogsTotal: Prisma.Decimal;
  allocations: FefoAllocationItem[];
};

type LockedStockLotRow = {
  id: string;
  qtyRemaining: Prisma.Decimal;
  unitCost: Prisma.Decimal;
  expireDate: Date;
  batchCode: string;
};

/**
 * Mengalokasikan stok keluar secara FEFO dengan row-level lock (SELECT ... FOR UPDATE)
 * di dalam transaksi Prisma yang aktif. Mendukung pemotongan lintas batch (split-lot).
 */
export async function allocateFefoLots(
  tx: Prisma.TransactionClient,
  params: {
    apotekId: string;
    productId: string;
    productName: string;
    warehouseId: string;
    baseQty: Prisma.Decimal;
    mutationType: StockMutationType;
    saleInvoiceId?: string;
    prescriptionId?: string;
    priceSell?: Prisma.Decimal;
    priceDiscount?: Prisma.Decimal;
    todayWibStr: string;
    ignoreMinimumEdWarning: boolean;
    notesPrefix: string;
  },
): Promise<FefoAllocationResult> {
  const lockedLots = await tx.$queryRaw<LockedStockLotRow[]>`
    SELECT "id", "qtyRemaining", "unitCost", "expireDate", "batchCode"
    FROM "StockLot"
    WHERE "apotekId" = ${params.apotekId}
      AND "productId" = ${params.productId}
      AND "warehouseId" = ${params.warehouseId}
      AND "qtyRemaining" > 0
    ORDER BY "expireDate" ASC, "suppliedAt" ASC
    FOR UPDATE
  `;

  const totalAvailable = lockedLots.reduce(
    (sum, lot) => sum.add(D(lot.qtyRemaining)),
    D(0),
  );

  if (totalAvailable.lt(params.baseQty)) {
    throw new AppError(
      409,
      "INSUFFICIENT_STOCK",
      `Stok "${params.productName}" tidak mencukupi (tersedia ${totalAvailable.toFixed(4)}, dibutuhkan ${params.baseQty.toFixed(4)}).`,
      {
        productId: params.productId,
        available: totalAvailable.toFixed(4),
        requested: params.baseQty.toFixed(4),
      },
    );
  }

  let remainingNeeded = D(params.baseQty);
  let cogsTotal = D(0);
  const allocations: FefoAllocationItem[] = [];

  for (const lot of lockedLots) {
    if (remainingNeeded.lte(0)) break;

    const lotRemaining = D(lot.qtyRemaining);
    const take = Prisma.Decimal.min(remainingNeeded, lotRemaining);
    if (take.lte(0)) continue;

    const expireDateStr = lot.expireDate.toISOString().slice(0, 10);
    if (!params.ignoreMinimumEdWarning && expireDateStr <= params.todayWibStr) {
      throw new AppError(
        409,
        "EXPIRED_BATCH_WARNING",
        `Batch "${lot.batchCode}" untuk "${params.productName}" kedaluwarsa/mendekati ED (${expireDateStr}). Konfirmasi untuk tetap menjual.`,
        {
          productId: params.productId,
          productName: params.productName,
          batchCode: lot.batchCode,
          expireDate: expireDateStr,
        },
      );
    }

    const newRemaining = roundQty(lotRemaining.sub(take));
    await tx.stockLot.update({
      where: { id: lot.id },
      data: { qtyRemaining: newRemaining },
    });

    const unitCost = D(lot.unitCost);
    await tx.stockMutation.create({
      data: {
        apotekId: params.apotekId,
        productId: params.productId,
        warehouseId: params.warehouseId,
        stockLotId: lot.id,
        mutationType: params.mutationType,
        qtyDelta: roundQty(take).neg(),
        unitCost,
        priceSell: params.priceSell ?? null,
        priceDiscount: params.priceDiscount ?? null,
        saleInvoiceId: params.saleInvoiceId ?? null,
        prescriptionId: params.prescriptionId ?? null,
        notes: `${params.notesPrefix} (Batch ${lot.batchCode})`,
      },
    });

    cogsTotal = roundQty(cogsTotal.add(take.mul(unitCost)));
    allocations.push({
      stockLotId: lot.id,
      batchCode: lot.batchCode,
      expireDate: expireDateStr,
      qtyTaken: roundQty(take),
      unitCost,
    });

    remainingNeeded = roundQty(remainingNeeded.sub(take));
  }

  return {
    cogsTotal,
    allocations,
  };
}
