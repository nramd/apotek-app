import "server-only";
import { PriceChannel } from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D, roundMoney } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type {
  BarcodeProductRow,
  ExpiredDisposalDto,
  ExpiringLotRow,
  InventoryLotOption,
  ProductConditionSummary,
  StockAdjustmentDto,
  StockOpnameDetail,
  StockOpnameListItem,
  StockTransferDto,
} from "./dto";

export async function listExpiringLots(
  ctx: ApotekContext,
  opts?: { warehouseId?: string; horizonDays?: number | null; q?: string },
): Promise<ExpiringLotRow[]> {
  const now = new Date();
  const limitDate =
    opts?.horizonDays !== undefined && opts.horizonDays !== null
      ? new Date(now.getTime() + opts.horizonDays * 24 * 60 * 60 * 1000)
      : undefined;

  const lots = await prisma.stockLot.findMany({
    where: {
      apotekId: ctx.apotek.id,
      qtyRemaining: { gt: 0 },
      ...(opts?.warehouseId ? { warehouseId: opts.warehouseId } : {}),
      ...(limitDate ? { expireDate: { lte: limitDate } } : {}),
      ...(opts?.q
        ? {
            OR: [
              { batchCode: { contains: opts.q, mode: "insensitive" } },
              {
                product: {
                  name: { contains: opts.q, mode: "insensitive" },
                },
              },
              {
                product: {
                  sku: { contains: opts.q, mode: "insensitive" },
                },
              },
            ],
          }
        : {}),
    },
    orderBy: [{ expireDate: "asc" }, { suppliedAt: "asc" }],
    include: {
      warehouse: { select: { name: true } },
      product: {
        select: {
          id: true,
          name: true,
          sku: true,
          rackLocation: { select: { name: true } },
          packagingUnits: {
            where: { isDefault: true },
            select: { label: true },
          },
        },
      },
    },
  });

  return lots.map((lot) => {
    const daysLeft = Math.ceil(
      (lot.expireDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
    );
    const val = roundMoney(D(lot.qtyRemaining).mul(D(lot.unitCost)));
    return {
      id: lot.id,
      productId: lot.productId,
      productName: lot.product.name,
      sku: lot.product.sku,
      warehouseId: lot.warehouseId,
      warehouseName: lot.warehouse.name,
      rackName: lot.product.rackLocation?.name ?? null,
      batchCode: lot.batchCode,
      expireDate: lot.expireDate.toISOString().slice(0, 10),
      daysLeft,
      qtyRemaining: lot.qtyRemaining.toFixed(4),
      unitLabel: lot.product.packagingUnits[0]?.label ?? "Unit",
      unitCost: lot.unitCost.toFixed(4),
      stockValue: val.toFixed(2),
    };
  });
}

export async function listExpiredDisposals(
  ctx: ApotekContext,
): Promise<ExpiredDisposalDto[]> {
  const rows = await prisma.expiredDisposal.findMany({
    where: { apotekId: ctx.apotek.id },
    orderBy: { disposedAt: "desc" },
    take: 50,
    include: {
      warehouse: { select: { name: true } },
      product: {
        select: {
          name: true,
          packagingUnits: {
            where: { isDefault: true },
            select: { label: true },
          },
        },
      },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    warehouseName: r.warehouse.name,
    productName: r.product.name,
    batchCode: r.batchCode,
    expireDate: r.expireDate.toISOString().slice(0, 10),
    qtyDisposed: r.qtyDisposed.toFixed(4),
    unitLabel: r.product.packagingUnits[0]?.label ?? "Unit",
    unitCost: r.unitCost.toFixed(4),
    totalLossValue: r.totalLossValue.toFixed(2),
    method: r.method,
    witnessName: r.witnessName,
    notes: r.notes,
    disposedAt: r.disposedAt.toISOString(),
  }));
}

export async function listStockOpnames(
  ctx: ApotekContext,
): Promise<StockOpnameListItem[]> {
  const rows = await prisma.stockOpname.findMany({
    where: { apotekId: ctx.apotek.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      warehouse: { select: { name: true } },
      rackLocation: { select: { name: true } },
      _count: { select: { items: true } },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    warehouseId: r.warehouseId,
    warehouseName: r.warehouse.name,
    rackName: r.rackLocation?.name ?? null,
    status: r.status,
    itemCount: r._count.items,
    totalDiffValue: r.totalDiffValue.toFixed(2),
    notes: r.notes,
    createdAt: r.createdAt.toISOString(),
    completedAt: r.completedAt ? r.completedAt.toISOString() : null,
  }));
}

export async function getStockOpnameDetail(
  ctx: ApotekContext,
  id: string,
): Promise<StockOpnameDetail> {
  const row = await prisma.stockOpname.findFirst({
    where: { id, apotekId: ctx.apotek.id },
    include: {
      warehouse: { select: { name: true } },
      rackLocation: { select: { name: true } },
      items: {
        orderBy: [{ product: { name: "asc" } }, { expireDate: "asc" }],
        include: {
          product: { select: { name: true, sku: true } },
        },
      },
    },
  });

  if (!row) {
    throw new AppError(404, "OPNAME_NOT_FOUND", "Dokumen stok opname tidak ditemukan.");
  }

  return {
    id: row.id,
    code: row.code,
    warehouseId: row.warehouseId,
    warehouseName: row.warehouse.name,
    rackLocationId: row.rackLocationId,
    rackName: row.rackLocation?.name ?? null,
    status: row.status,
    itemCount: row.items.length,
    totalDiffValue: row.totalDiffValue.toFixed(2),
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    items: row.items.map((it) => ({
      id: it.id,
      productId: it.productId,
      productName: it.product.name,
      sku: it.product.sku,
      stockLotId: it.stockLotId,
      batchCode: it.batchCode,
      expireDate: it.expireDate.toISOString().slice(0, 10),
      unitLabel: it.unitLabel,
      unitCost: it.unitCost.toFixed(4),
      systemQty: it.systemQty.toFixed(4),
      physicalQty: it.physicalQty.toFixed(4),
      diffQty: it.diffQty.toFixed(4),
      diffValue: it.diffValue.toFixed(2),
      notes: it.notes,
    })),
  };
}

export async function listStockAdjustments(
  ctx: ApotekContext,
): Promise<StockAdjustmentDto[]> {
  const rows = await prisma.stockAdjustment.findMany({
    where: { apotekId: ctx.apotek.id },
    orderBy: { adjustmentDate: "desc" },
    take: 50,
    include: {
      warehouse: { select: { name: true } },
      items: {
        include: {
          product: { select: { name: true } },
        },
      },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    warehouseId: r.warehouseId,
    warehouseName: r.warehouse.name,
    reason: r.reason,
    adjustmentDate: r.adjustmentDate.toISOString(),
    totalDiffValue: r.totalDiffValue.toFixed(2),
    notes: r.notes,
    items: r.items.map((it) => ({
      id: it.id,
      productName: it.product.name,
      batchCode: it.batchCode,
      expireDate: it.expireDate.toISOString().slice(0, 10),
      unitLabel: it.unitLabel,
      unitCost: it.unitCost.toFixed(4),
      qtyBefore: it.qtyBefore.toFixed(4),
      qtyDelta: it.qtyDelta.toFixed(4),
      qtyAfter: it.qtyAfter.toFixed(4),
      diffValue: it.diffValue.toFixed(2),
      notes: it.notes,
    })),
  }));
}

export async function listStockTransfers(
  ctx: ApotekContext,
): Promise<StockTransferDto[]> {
  const rows = await prisma.stockTransfer.findMany({
    where: { apotekId: ctx.apotek.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      fromWarehouse: { select: { name: true } },
      toWarehouse: { select: { name: true } },
      items: {
        include: {
          product: { select: { name: true } },
          packagingUnit: { select: { label: true } },
        },
      },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    fromWarehouseId: r.fromWarehouseId,
    fromWarehouseName: r.fromWarehouse.name,
    toWarehouseId: r.toWarehouseId,
    toWarehouseName: r.toWarehouse.name,
    status: r.status,
    transferDate: r.transferDate.toISOString(),
    totalValue: r.totalValue.toFixed(2),
    notes: r.notes,
    completedAt: r.completedAt ? r.completedAt.toISOString() : null,
    items: r.items.map((it) => ({
      id: it.id,
      productId: it.productId,
      productName: it.product.name,
      sourceStockLotId: it.sourceStockLotId,
      targetStockLotId: it.targetStockLotId,
      packagingUnitLabel: it.packagingUnit.label,
      batchCode: it.batchCode,
      expireDate: it.expireDate.toISOString().slice(0, 10),
      qty: it.qty.toFixed(4),
      baseQty: it.baseQty.toFixed(4),
      unitCost: it.unitCost.toFixed(4),
      subtotalValue: it.subtotalValue.toFixed(2),
    })),
  }));
}

export async function getActiveLotsForWarehouse(
  ctx: ApotekContext,
  warehouseId: string,
): Promise<InventoryLotOption[]> {
  const lots = await prisma.stockLot.findMany({
    where: {
      apotekId: ctx.apotek.id,
      warehouseId,
      qtyRemaining: { gt: 0 },
      product: { deletedAt: null },
    },
    orderBy: [{ product: { name: "asc" } }, { expireDate: "asc" }],
    include: {
      product: {
        select: {
          id: true,
          name: true,
          sku: true,
          packagingUnits: {
            orderBy: [{ isDefault: "desc" }, { label: "asc" }],
          },
        },
      },
    },
  });

  return lots.map((lot) => {
    const def =
      lot.product.packagingUnits.find((u) => u.isDefault) ??
      lot.product.packagingUnits[0];
    return {
      id: lot.id,
      productId: lot.productId,
      productName: lot.product.name,
      sku: lot.product.sku,
      batchCode: lot.batchCode,
      expireDate: lot.expireDate.toISOString().slice(0, 10),
      qtyRemaining: lot.qtyRemaining.toFixed(4),
      unitCost: lot.unitCost.toFixed(4),
      defaultUnitLabel: def?.label ?? "Unit",
      units: lot.product.packagingUnits.map((u) => ({
        id: u.id,
        label: u.label,
        dividend: u.dividend.toFixed(6),
        divisor: u.divisor.toFixed(6),
        isDefault: u.isDefault,
      })),
    };
  });
}

export async function getProductConditionSummary(
  ctx: ApotekContext,
): Promise<ProductConditionSummary> {
  const [products, lotSums] = await Promise.all([
    prisma.product.findMany({
      where: { apotekId: ctx.apotek.id, deletedAt: null },
      select: { id: true, allowedToSell: true, stockMinimum: true },
    }),
    prisma.stockLot.groupBy({
      by: ["productId"],
      where: { apotekId: ctx.apotek.id, qtyRemaining: { gt: 0 } },
      _sum: { qtyRemaining: true },
    }),
  ]);

  const stockMap = new Map(
    lotSums.map((s) => [s.productId, D(s._sum.qtyRemaining ?? 0)]),
  );

  let sellableCount = 0;
  let notSellableCount = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  for (const p of products) {
    if (p.allowedToSell) sellableCount += 1;
    else notSellableCount += 1;

    const total = stockMap.get(p.id) ?? D(0);
    if (total.lte(0)) {
      outOfStockCount += 1;
    } else if (total.lte(p.stockMinimum)) {
      lowStockCount += 1;
    }
  }

  return {
    sellableCount,
    notSellableCount,
    lowStockCount,
    outOfStockCount,
  };
}

export async function listProductsForBarcode(
  ctx: ApotekContext,
): Promise<BarcodeProductRow[]> {
  const products = await prisma.product.findMany({
    where: { apotekId: ctx.apotek.id, deletedAt: null },
    orderBy: { name: "asc" },
    include: {
      rackLocation: { select: { name: true } },
      packagingUnits: {
        where: { isDefault: true },
        select: { id: true, label: true },
      },
      priceSellTiers: {
        where: {
          channel: PriceChannel.OFFLINE,
          minQty: null,
          membershipCode: null,
        },
        select: { packagingUnitId: true, value: true },
      },
    },
  });

  return products.map((p) => {
    const defUnit = p.packagingUnits[0];
    const baseTier =
      p.priceSellTiers.find((t) => t.packagingUnitId === defUnit?.id) ??
      p.priceSellTiers[0];
    return {
      id: p.id,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      rackName: p.rackLocation?.name ?? null,
      defaultUnitLabel: defUnit?.label ?? "Unit",
      baseSellPrice: baseTier ? baseTier.value.toFixed(2) : null,
    };
  });
}
