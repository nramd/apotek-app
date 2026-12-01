import "server-only";
import {
  LedgerReferenceType,
  Prisma,
  StockMutationType,
  StockOpnameStatus,
  StockTransferStatus,
} from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D, roundMoney, roundQty, toBaseQty } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type {
  ExpiredDisposalCreateInput,
  StockAdjustmentCreateInput,
  StockOpnameCreateInput,
  StockOpnameUpdateInput,
  StockTransferCreateInput,
} from "@/lib/validation/inventory";
import { nextSequence } from "@/server/sequence";
import type {
  ExpiredDisposalDto,
  StockAdjustmentDto,
  StockOpnameDetail,
  StockTransferDto,
} from "./dto";
import { getStockOpnameDetail } from "./queries";

function getWibYyMmDd(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "26";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}${m}${d}`;
}

function formatDocNumber(prefix: string, seq: number): string {
  return `${prefix}-${getWibYyMmDd()}-${String(seq).padStart(3, "0")}`;
}

// ============================================================================
// 1. PEMUSNAHAN STOK KADALUARSA (EXPIRED DISPOSAL)
// ============================================================================

export async function createExpiredDisposal(
  ctx: ApotekContext,
  input: ExpiredDisposalCreateInput,
): Promise<ExpiredDisposalDto> {
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<
      {
        id: string;
        productId: string;
        warehouseId: string;
        batchCode: string;
        expireDate: Date;
        unitCost: Prisma.Decimal;
        qtyRemaining: Prisma.Decimal;
      }[]
    >`
      SELECT "id", "productId", "warehouseId", "batchCode", "expireDate", "unitCost", "qtyRemaining"
      FROM "StockLot"
      WHERE "id" = ${input.stockLotId} AND "apotekId" = ${ctx.apotek.id}
      FOR UPDATE
    `;

    const lot = locked[0];
    if (!lot) {
      throw new AppError(404, "STOCK_LOT_NOT_FOUND", "Lot stok tidak ditemukan.");
    }

    const qtyDisposed = roundQty(D(input.qtyDisposed));
    if (D(lot.qtyRemaining).lt(qtyDisposed)) {
      throw new AppError(
        409,
        "INSUFFICIENT_STOCK",
        `Sisa stok batch ${lot.batchCode} hanya ${lot.qtyRemaining.toFixed(2)}, tidak cukup untuk dimusnahkan ${qtyDisposed.toFixed(2)}.`,
      );
    }

    const [product, warehouse] = await Promise.all([
      tx.product.findUniqueOrThrow({
        where: { id: lot.productId },
        select: {
          name: true,
          packagingUnits: { where: { isDefault: true }, select: { label: true } },
        },
      }),
      tx.warehouse.findUniqueOrThrow({
        where: { id: lot.warehouseId },
        select: { name: true },
      }),
    ]);

    const seq = await nextSequence(tx, ctx.apotek.id, `DSP_${getWibYyMmDd()}`);
    const code = formatDocNumber("DSP", seq);
    const totalLoss = roundMoney(qtyDisposed.mul(D(lot.unitCost)));
    const now = new Date();

    await tx.stockLot.update({
      where: { id: lot.id },
      data: {
        qtyRemaining: roundQty(D(lot.qtyRemaining).sub(qtyDisposed)),
      },
    });

    const disposal = await tx.expiredDisposal.create({
      data: {
        apotekId: ctx.apotek.id,
        code,
        warehouseId: lot.warehouseId,
        productId: lot.productId,
        stockLotId: lot.id,
        batchCode: lot.batchCode,
        expireDate: lot.expireDate,
        qtyDisposed,
        unitCost: lot.unitCost,
        totalLossValue: totalLoss,
        method: input.method,
        witnessName: input.witnessName ?? null,
        notes: input.notes ?? null,
        disposedAt: now,
        createdByUserId: ctx.userId,
      },
    });

    await tx.stockMutation.create({
      data: {
        apotekId: ctx.apotek.id,
        productId: lot.productId,
        warehouseId: lot.warehouseId,
        stockLotId: lot.id,
        mutationType: StockMutationType.EXPIRED_DISPOSAL,
        qtyDelta: qtyDisposed.negated(),
        unitCost: lot.unitCost,
        notes: `Pemusnahan ED ${code} (${input.method})`,
      },
    });

    if (totalLoss.gt(0)) {
      await tx.ledgerEntry.createMany({
        data: [
          {
            apotekId: ctx.apotek.id,
            referenceType: LedgerReferenceType.EXPIRED_DISPOSAL,
            accountPath: "expense/inventory/expired-loss",
            debit: totalLoss,
            credit: D(0),
            notes: `Beban pemusnahan ED ${code} (${product.name} · ${lot.batchCode})`,
            userCreatedAt: now,
          },
          {
            apotekId: ctx.apotek.id,
            referenceType: LedgerReferenceType.EXPIRED_DISPOSAL,
            accountPath: `asset/inventory/warehouse/${lot.warehouseId}`,
            debit: D(0),
            credit: totalLoss,
            notes: `Pengurangan persediaan pemusnahan ED ${code}`,
            userCreatedAt: now,
          },
        ],
      });
    }

    return {
      id: disposal.id,
      code: disposal.code,
      warehouseName: warehouse.name,
      productName: product.name,
      batchCode: disposal.batchCode,
      expireDate: disposal.expireDate.toISOString().slice(0, 10),
      qtyDisposed: disposal.qtyDisposed.toFixed(4),
      unitLabel: product.packagingUnits[0]?.label ?? "Unit",
      unitCost: disposal.unitCost.toFixed(4),
      totalLossValue: disposal.totalLossValue.toFixed(2),
      method: disposal.method,
      witnessName: disposal.witnessName,
      notes: disposal.notes,
      disposedAt: disposal.disposedAt.toISOString(),
    };
  });
}

// ============================================================================
// 2. STOK OPNAME
// ============================================================================

export async function createStockOpname(
  ctx: ApotekContext,
  input: StockOpnameCreateInput,
): Promise<StockOpnameDetail> {
  const opnameId = await prisma.$transaction(async (tx) => {
    const warehouse = await tx.warehouse.findFirst({
      where: {
        id: input.warehouseId,
        apotekId: ctx.apotek.id,
        isActive: true,
      },
      select: { id: true },
    });
    if (!warehouse) {
      throw new AppError(400, "INVALID_WAREHOUSE", "Gudang tidak valid atau tidak aktif.");
    }

    if (input.rackLocationId) {
      const rack = await tx.rackLocation.findFirst({
        where: { id: input.rackLocationId, warehouseId: warehouse.id },
        select: { id: true },
      });
      if (!rack) {
        throw new AppError(400, "INVALID_RACK", "Rak penyimpanan tidak sesuai gudang.");
      }
    }

    const lots = await tx.stockLot.findMany({
      where: {
        apotekId: ctx.apotek.id,
        warehouseId: warehouse.id,
        qtyRemaining: { gt: 0 },
        product: {
          deletedAt: null,
          ...(input.rackLocationId ? { rackLocationId: input.rackLocationId } : {}),
        },
      },
      orderBy: [{ product: { name: "asc" } }, { expireDate: "asc" }],
      include: {
        product: {
          select: {
            id: true,
            packagingUnits: { where: { isDefault: true }, select: { label: true } },
          },
        },
      },
    });

    if (lots.length === 0) {
      throw new AppError(
        400,
        "NO_ACTIVE_LOTS",
        "Tidak ada lot stok aktif pada gudang/rak yang dipilih untuk di-opname.",
      );
    }

    const seq = await nextSequence(tx, ctx.apotek.id, `OPN_${getWibYyMmDd()}`);
    const code = formatDocNumber("OPN", seq);

    const created = await tx.stockOpname.create({
      data: {
        apotekId: ctx.apotek.id,
        code,
        warehouseId: warehouse.id,
        rackLocationId: input.rackLocationId ?? null,
        status: StockOpnameStatus.DRAFT,
        totalDiffValue: D(0),
        notes: input.notes ?? null,
        createdByUserId: ctx.userId,
        items: {
          create: lots.map((lot) => ({
            productId: lot.productId,
            stockLotId: lot.id,
            batchCode: lot.batchCode,
            expireDate: lot.expireDate,
            unitLabel: lot.product.packagingUnits[0]?.label ?? "Unit",
            unitCost: lot.unitCost,
            systemQty: lot.qtyRemaining,
            physicalQty: lot.qtyRemaining,
            diffQty: D(0),
            diffValue: D(0),
          })),
        },
      },
    });

    return created.id;
  });

  return getStockOpnameDetail(ctx, opnameId);
}

export async function updateStockOpnameDraft(
  ctx: ApotekContext,
  id: string,
  input: StockOpnameUpdateInput,
): Promise<StockOpnameDetail> {
  await prisma.$transaction(async (tx) => {
    const opname = await tx.stockOpname.findFirst({
      where: { id, apotekId: ctx.apotek.id },
      include: { items: true },
    });
    if (!opname) {
      throw new AppError(404, "OPNAME_NOT_FOUND", "Dokumen stok opname tidak ditemukan.");
    }
    if (opname.status !== StockOpnameStatus.DRAFT) {
      throw new AppError(
        409,
        "OPNAME_NOT_DRAFT",
        "Hanya stok opname berstatus DRAFT yang dapat diubah.",
      );
    }

    const updateMap = new Map(input.items.map((it) => [it.id, it]));
    let totalDiffValue = D(0);

    for (const existing of opname.items) {
      const patch = updateMap.get(existing.id);
      const physical = patch
        ? roundQty(D(patch.physicalQty))
        : D(existing.physicalQty);
      const diffQty = roundQty(physical.sub(D(existing.systemQty)));
      const diffValue = roundMoney(diffQty.mul(D(existing.unitCost)));
      totalDiffValue = roundMoney(totalDiffValue.add(diffValue));

      if (patch) {
        await tx.stockOpnameItem.update({
          where: { id: existing.id },
          data: {
            physicalQty: physical,
            diffQty,
            diffValue,
            notes: patch.notes ?? null,
          },
        });
      }
    }

    await tx.stockOpname.update({
      where: { id: opname.id },
      data: {
        totalDiffValue,
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
      },
    });
  });

  return getStockOpnameDetail(ctx, id);
}

export async function finalizeStockOpname(
  ctx: ApotekContext,
  id: string,
): Promise<StockOpnameDetail> {
  await prisma.$transaction(async (tx) => {
    const lockedOpname = await tx.$queryRaw<
      {
        id: string;
        code: string;
        warehouseId: string;
        status: StockOpnameStatus;
      }[]
    >`
      SELECT "id", "code", "warehouseId", "status"
      FROM "StockOpname"
      WHERE "id" = ${id} AND "apotekId" = ${ctx.apotek.id}
      FOR UPDATE
    `;

    const opname = lockedOpname[0];
    if (!opname) {
      throw new AppError(404, "OPNAME_NOT_FOUND", "Dokumen stok opname tidak ditemukan.");
    }
    if (opname.status !== StockOpnameStatus.DRAFT) {
      throw new AppError(
        409,
        "OPNAME_ALREADY_FINALIZED",
        `Stok opname ${opname.code} sudah berstatus ${opname.status}.`,
      );
    }

    const items = await tx.stockOpnameItem.findMany({
      where: { stockOpnameId: opname.id },
      orderBy: { id: "asc" },
    });

    const now = new Date();
    let totalDiffValue = D(0);

    for (const item of items) {
      const lockedLot = await tx.$queryRaw<
        { id: string; qtyRemaining: Prisma.Decimal; unitCost: Prisma.Decimal }[]
      >`
        SELECT "id", "qtyRemaining", "unitCost"
        FROM "StockLot"
        WHERE "id" = ${item.stockLotId} AND "apotekId" = ${ctx.apotek.id}
        FOR UPDATE
      `;

      const lot = lockedLot[0];
      if (!lot) {
        throw new AppError(
          404,
          "STOCK_LOT_NOT_FOUND",
          `Lot batch ${item.batchCode} tidak ditemukan saat finalisasi.`,
        );
      }

      const currentSystem = roundQty(D(lot.qtyRemaining));
      const physical = roundQty(D(item.physicalQty));
      const diffQty = roundQty(physical.sub(currentSystem));
      const diffValue = roundMoney(diffQty.mul(D(lot.unitCost)));
      totalDiffValue = roundMoney(totalDiffValue.add(diffValue));

      await tx.stockOpnameItem.update({
        where: { id: item.id },
        data: {
          systemQty: currentSystem,
          diffQty,
          diffValue,
        },
      });

      if (!diffQty.eq(0)) {
        await tx.stockLot.update({
          where: { id: lot.id },
          data: { qtyRemaining: physical },
        });

        await tx.stockMutation.create({
          data: {
            apotekId: ctx.apotek.id,
            productId: item.productId,
            warehouseId: opname.warehouseId,
            stockLotId: lot.id,
            mutationType: StockMutationType.OPNAME_ADJUSTMENT,
            qtyDelta: diffQty,
            unitCost: lot.unitCost,
            notes: `Stok Opname ${opname.code}${item.notes ? ` · ${item.notes}` : ""}`,
          },
        });
      }
    }

    if (!totalDiffValue.eq(0)) {
      const absVal = totalDiffValue.abs();
      if (totalDiffValue.gt(0)) {
        await tx.ledgerEntry.createMany({
          data: [
            {
              apotekId: ctx.apotek.id,
              referenceType: LedgerReferenceType.STOCK_ADJUSTMENT,
              accountPath: `asset/inventory/warehouse/${opname.warehouseId}`,
              debit: absVal,
              credit: D(0),
              notes: `Surplus stok opname ${opname.code}`,
              userCreatedAt: now,
            },
            {
              apotekId: ctx.apotek.id,
              referenceType: LedgerReferenceType.STOCK_ADJUSTMENT,
              accountPath: "income/inventory/opname-gain",
              debit: D(0),
              credit: absVal,
              notes: `Selisih lebih stok opname ${opname.code}`,
              userCreatedAt: now,
            },
          ],
        });
      } else {
        await tx.ledgerEntry.createMany({
          data: [
            {
              apotekId: ctx.apotek.id,
              referenceType: LedgerReferenceType.STOCK_ADJUSTMENT,
              accountPath: "expense/inventory/opname-loss",
              debit: absVal,
              credit: D(0),
              notes: `Selisih kurang stok opname ${opname.code}`,
              userCreatedAt: now,
            },
            {
              apotekId: ctx.apotek.id,
              referenceType: LedgerReferenceType.STOCK_ADJUSTMENT,
              accountPath: `asset/inventory/warehouse/${opname.warehouseId}`,
              debit: D(0),
              credit: absVal,
              notes: `Penyesuaian persediaan opname ${opname.code}`,
              userCreatedAt: now,
            },
          ],
        });
      }
    }

    await tx.stockOpname.update({
      where: { id: opname.id },
      data: {
        status: StockOpnameStatus.COMPLETED,
        totalDiffValue,
        completedByUserId: ctx.userId,
        completedAt: now,
      },
    });
  });

  return getStockOpnameDetail(ctx, id);
}

export async function cancelStockOpname(
  ctx: ApotekContext,
  id: string,
): Promise<StockOpnameDetail> {
  await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<
      { id: string; status: StockOpnameStatus }[]
    >`
      SELECT "id", "status"
      FROM "StockOpname"
      WHERE "id" = ${id} AND "apotekId" = ${ctx.apotek.id}
      FOR UPDATE
    `;
    const row = locked[0];
    if (!row) {
      throw new AppError(404, "OPNAME_NOT_FOUND", "Dokumen stok opname tidak ditemukan.");
    }
    if (row.status !== StockOpnameStatus.DRAFT) {
      throw new AppError(
        409,
        "OPNAME_NOT_DRAFT",
        "Hanya opname berstatus DRAFT yang dapat dibatalkan.",
      );
    }

    await tx.stockOpname.update({
      where: { id: row.id },
      data: { status: StockOpnameStatus.CANCELLED },
    });
  });

  return getStockOpnameDetail(ctx, id);
}

// ============================================================================
// 3. PENYESUAIAN STOK MANUAL (STOCK ADJUSTMENT)
// ============================================================================

export async function createStockAdjustment(
  ctx: ApotekContext,
  input: StockAdjustmentCreateInput,
): Promise<StockAdjustmentDto> {
  return prisma.$transaction(async (tx) => {
    const warehouse = await tx.warehouse.findFirst({
      where: {
        id: input.warehouseId,
        apotekId: ctx.apotek.id,
        isActive: true,
      },
      select: { id: true, name: true },
    });
    if (!warehouse) {
      throw new AppError(400, "INVALID_WAREHOUSE", "Gudang tidak valid atau tidak aktif.");
    }

    const seq = await nextSequence(tx, ctx.apotek.id, `ADJ_${getWibYyMmDd()}`);
    const code = formatDocNumber("ADJ", seq);
    const adjDate = new Date(`${input.adjustmentDate}T00:00:00.000Z`);
    const now = new Date();

    let totalDiffValue = D(0);
    const itemCreates: {
      productId: string;
      productName: string;
      stockLotId: string;
      batchCode: string;
      expireDate: Date;
      unitLabel: string;
      unitCost: Prisma.Decimal;
      qtyBefore: Prisma.Decimal;
      qtyDelta: Prisma.Decimal;
      qtyAfter: Prisma.Decimal;
      diffValue: Prisma.Decimal;
      notes: string | null;
    }[] = [];

    for (const line of input.items) {
      const lockedLot = await tx.$queryRaw<
        {
          id: string;
          productId: string;
          warehouseId: string;
          batchCode: string;
          expireDate: Date;
          unitCost: Prisma.Decimal;
          qtyRemaining: Prisma.Decimal;
        }[]
      >`
        SELECT "id", "productId", "warehouseId", "batchCode", "expireDate", "unitCost", "qtyRemaining"
        FROM "StockLot"
        WHERE "id" = ${line.stockLotId} AND "apotekId" = ${ctx.apotek.id}
        FOR UPDATE
      `;
      const lot = lockedLot[0];
      if (!lot || lot.warehouseId !== warehouse.id) {
        throw new AppError(
          404,
          "STOCK_LOT_NOT_FOUND",
          "Lot stok tidak ditemukan pada gudang yang dipilih.",
        );
      }

      const product = await tx.product.findUniqueOrThrow({
        where: { id: lot.productId },
        select: {
          name: true,
          packagingUnits: { where: { isDefault: true }, select: { label: true } },
        },
      });

      const qtyAbs = roundQty(D(line.qty));
      const qtyDelta = line.direction === "IN" ? qtyAbs : qtyAbs.negated();
      const qtyBefore = roundQty(D(lot.qtyRemaining));
      const qtyAfter = roundQty(qtyBefore.add(qtyDelta));

      if (qtyAfter.lt(0)) {
        throw new AppError(
          409,
          "INSUFFICIENT_STOCK",
          `Stok batch ${lot.batchCode} (${product.name}) tersisa ${qtyBefore.toFixed(2)}, tidak dapat dikurangi ${qtyAbs.toFixed(2)}.`,
        );
      }

      const diffValue = roundMoney(qtyDelta.mul(D(lot.unitCost)));
      totalDiffValue = roundMoney(totalDiffValue.add(diffValue));

      await tx.stockLot.update({
        where: { id: lot.id },
        data: { qtyRemaining: qtyAfter },
      });

      await tx.stockMutation.create({
        data: {
          apotekId: ctx.apotek.id,
          productId: lot.productId,
          warehouseId: warehouse.id,
          stockLotId: lot.id,
          mutationType: StockMutationType.MANUAL_ADJUSTMENT,
          qtyDelta,
          unitCost: lot.unitCost,
          notes: `Penyesuaian ${code} (${input.reason})${line.notes ? ` · ${line.notes}` : ""}`,
        },
      });

      itemCreates.push({
        productId: lot.productId,
        productName: product.name,
        stockLotId: lot.id,
        batchCode: lot.batchCode,
        expireDate: lot.expireDate,
        unitLabel: product.packagingUnits[0]?.label ?? "Unit",
        unitCost: lot.unitCost,
        qtyBefore,
        qtyDelta,
        qtyAfter,
        diffValue,
        notes: line.notes ?? null,
      });
    }

    const created = await tx.stockAdjustment.create({
      data: {
        apotekId: ctx.apotek.id,
        code,
        warehouseId: warehouse.id,
        reason: input.reason,
        adjustmentDate: adjDate,
        totalDiffValue,
        notes: input.notes ?? null,
        createdByUserId: ctx.userId,
        items: {
          create: itemCreates.map((it) => ({
            productId: it.productId,
            stockLotId: it.stockLotId,
            batchCode: it.batchCode,
            expireDate: it.expireDate,
            unitLabel: it.unitLabel,
            unitCost: it.unitCost,
            qtyBefore: it.qtyBefore,
            qtyDelta: it.qtyDelta,
            qtyAfter: it.qtyAfter,
            diffValue: it.diffValue,
            notes: it.notes,
          })),
        },
      },
      include: { items: true },
    });

    if (!totalDiffValue.eq(0)) {
      const absVal = totalDiffValue.abs();
      if (totalDiffValue.gt(0)) {
        await tx.ledgerEntry.createMany({
          data: [
            {
              apotekId: ctx.apotek.id,
              referenceType: LedgerReferenceType.STOCK_ADJUSTMENT,
              accountPath: `asset/inventory/warehouse/${warehouse.id}`,
              debit: absVal,
              credit: D(0),
              notes: `Penyesuaian stok masuk ${code} (${input.reason})`,
              userCreatedAt: now,
            },
            {
              apotekId: ctx.apotek.id,
              referenceType: LedgerReferenceType.STOCK_ADJUSTMENT,
              accountPath: "income/inventory/adjustment-gain",
              debit: D(0),
              credit: absVal,
              notes: `Selisih tambah penyesuaian ${code}`,
              userCreatedAt: now,
            },
          ],
        });
      } else {
        await tx.ledgerEntry.createMany({
          data: [
            {
              apotekId: ctx.apotek.id,
              referenceType: LedgerReferenceType.STOCK_ADJUSTMENT,
              accountPath: "expense/inventory/adjustment-loss",
              debit: absVal,
              credit: D(0),
              notes: `Beban penyesuaian stok ${code} (${input.reason})`,
              userCreatedAt: now,
            },
            {
              apotekId: ctx.apotek.id,
              referenceType: LedgerReferenceType.STOCK_ADJUSTMENT,
              accountPath: `asset/inventory/warehouse/${warehouse.id}`,
              debit: D(0),
              credit: absVal,
              notes: `Pengurangan persediaan penyesuaian ${code}`,
              userCreatedAt: now,
            },
          ],
        });
      }
    }

    return {
      id: created.id,
      code: created.code,
      warehouseId: warehouse.id,
      warehouseName: warehouse.name,
      reason: created.reason,
      adjustmentDate: created.adjustmentDate.toISOString(),
      totalDiffValue: created.totalDiffValue.toFixed(2),
      notes: created.notes,
      items: created.items.map((it, idx) => ({
        id: it.id,
        productName: itemCreates[idx]?.productName ?? "-",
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
    };
  });
}

// ============================================================================
// 4. PERPINDAHAN / MUTASI ANTAR GUDANG (STOCK TRANSFER)
// ============================================================================

async function executeTransferStockMove(
  tx: Prisma.TransactionClient,
  apotekId: string,
  transfer: {
    id: string;
    code: string;
    fromWarehouseId: string;
    toWarehouseId: string;
  },
) {
  const items = await tx.stockTransferItem.findMany({
    where: { stockTransferId: transfer.id },
    orderBy: { id: "asc" },
  });

  const now = new Date();
  let totalValue = D(0);

  for (const item of items) {
    const lockedSource = await tx.$queryRaw<
      {
        id: string;
        productId: string;
        warehouseId: string;
        supplierId: string | null;
        ownerId: string;
        batchCode: string;
        expireDate: Date;
        unitCost: Prisma.Decimal;
        qtyRemaining: Prisma.Decimal;
        suppliedAt: Date;
      }[]
    >`
      SELECT "id", "productId", "warehouseId", "supplierId", "ownerId", "batchCode", "expireDate", "unitCost", "qtyRemaining", "suppliedAt"
      FROM "StockLot"
      WHERE "id" = ${item.sourceStockLotId} AND "apotekId" = ${apotekId}
      FOR UPDATE
    `;

    const sourceLot = lockedSource[0];
    if (!sourceLot || sourceLot.warehouseId !== transfer.fromWarehouseId) {
      throw new AppError(
        404,
        "SOURCE_LOT_NOT_FOUND",
        `Lot sumber batch ${item.batchCode} tidak ditemukan di gudang asal.`,
      );
    }

    const baseQty = roundQty(D(item.baseQty));
    if (D(sourceLot.qtyRemaining).lt(baseQty)) {
      throw new AppError(
        409,
        "INSUFFICIENT_STOCK",
        `Stok batch ${sourceLot.batchCode} di gudang asal hanya ${sourceLot.qtyRemaining.toFixed(2)}, tidak cukup untuk pindah ${baseQty.toFixed(2)}.`,
      );
    }

    await tx.stockLot.update({
      where: { id: sourceLot.id },
      data: {
        qtyRemaining: roundQty(D(sourceLot.qtyRemaining).sub(baseQty)),
      },
    });

    await tx.stockMutation.create({
      data: {
        apotekId,
        productId: sourceLot.productId,
        warehouseId: transfer.fromWarehouseId,
        stockLotId: sourceLot.id,
        mutationType: StockMutationType.TRANSFER_OUT,
        qtyDelta: baseQty.negated(),
        unitCost: sourceLot.unitCost,
        notes: `Mutasi keluar ${transfer.code}`,
      },
    });

    // Pertahankan batchCode, expireDate, unitCost, supplierId, suppliedAt asli di gudang tujuan
    const existingTarget = await tx.stockLot.findFirst({
      where: {
        apotekId,
        productId: sourceLot.productId,
        warehouseId: transfer.toWarehouseId,
        batchCode: sourceLot.batchCode,
        expireDate: sourceLot.expireDate,
        unitCost: sourceLot.unitCost,
      },
    });

    let targetLotId: string;
    if (existingTarget) {
      await tx.$queryRaw`
        SELECT "id" FROM "StockLot" WHERE "id" = ${existingTarget.id} FOR UPDATE
      `;
      await tx.stockLot.update({
        where: { id: existingTarget.id },
        data: {
          qtyInitial: roundQty(D(existingTarget.qtyInitial).add(baseQty)),
          qtyRemaining: roundQty(D(existingTarget.qtyRemaining).add(baseQty)),
        },
      });
      targetLotId = existingTarget.id;
    } else {
      const createdTarget = await tx.stockLot.create({
        data: {
          apotekId,
          productId: sourceLot.productId,
          warehouseId: transfer.toWarehouseId,
          supplierId: sourceLot.supplierId,
          ownerId: sourceLot.ownerId,
          batchCode: sourceLot.batchCode,
          expireDate: sourceLot.expireDate,
          unitCost: sourceLot.unitCost,
          qtyInitial: baseQty,
          qtyRemaining: baseQty,
          suppliedAt: sourceLot.suppliedAt,
        },
      });
      targetLotId = createdTarget.id;
    }

    await tx.stockMutation.create({
      data: {
        apotekId,
        productId: sourceLot.productId,
        warehouseId: transfer.toWarehouseId,
        stockLotId: targetLotId,
        mutationType: StockMutationType.TRANSFER_IN,
        qtyDelta: baseQty,
        unitCost: sourceLot.unitCost,
        notes: `Mutasi masuk ${transfer.code}`,
      },
    });

    const lineVal = roundMoney(baseQty.mul(D(sourceLot.unitCost)));
    totalValue = roundMoney(totalValue.add(lineVal));

    await tx.stockTransferItem.update({
      where: { id: item.id },
      data: { targetStockLotId: targetLotId, subtotalValue: lineVal },
    });
  }

  if (totalValue.gt(0)) {
    await tx.ledgerEntry.createMany({
      data: [
        {
          apotekId,
          referenceType: LedgerReferenceType.STOCK_TRANSFER,
          accountPath: `asset/inventory/warehouse/${transfer.toWarehouseId}`,
          debit: totalValue,
          credit: D(0),
          notes: `Terima mutasi gudang ${transfer.code}`,
          userCreatedAt: now,
        },
        {
          apotekId,
          referenceType: LedgerReferenceType.STOCK_TRANSFER,
          accountPath: `asset/inventory/warehouse/${transfer.fromWarehouseId}`,
          debit: D(0),
          credit: totalValue,
          notes: `Kirim mutasi gudang ${transfer.code}`,
          userCreatedAt: now,
        },
      ],
    });
  }

  await tx.stockTransfer.update({
    where: { id: transfer.id },
    data: {
      status: StockTransferStatus.COMPLETED,
      totalValue,
      completedAt: now,
    },
  });
}

async function getTransferDto(
  tx: Prisma.TransactionClient,
  id: string,
): Promise<StockTransferDto> {
  const row = await tx.stockTransfer.findUniqueOrThrow({
    where: { id },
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

  return {
    id: row.id,
    code: row.code,
    fromWarehouseId: row.fromWarehouseId,
    fromWarehouseName: row.fromWarehouse.name,
    toWarehouseId: row.toWarehouseId,
    toWarehouseName: row.toWarehouse.name,
    status: row.status,
    transferDate: row.transferDate.toISOString(),
    totalValue: row.totalValue.toFixed(2),
    notes: row.notes,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    items: row.items.map((it) => ({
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
  };
}

export async function createStockTransfer(
  ctx: ApotekContext,
  input: StockTransferCreateInput,
): Promise<StockTransferDto> {
  return prisma.$transaction(async (tx) => {
    const [fromWh, toWh] = await Promise.all([
      tx.warehouse.findFirst({
        where: { id: input.fromWarehouseId, apotekId: ctx.apotek.id, isActive: true },
        select: { id: true },
      }),
      tx.warehouse.findFirst({
        where: { id: input.toWarehouseId, apotekId: ctx.apotek.id, isActive: true },
        select: { id: true },
      }),
    ]);

    if (!fromWh || !toWh) {
      throw new AppError(
        400,
        "INVALID_WAREHOUSE",
        "Gudang asal dan gudang tujuan harus aktif dan valid.",
      );
    }

    const seq = await nextSequence(tx, ctx.apotek.id, `TRF_${getWibYyMmDd()}`);
    const code = formatDocNumber("TRF", seq);
    const transferDate = new Date(`${input.transferDate}T00:00:00.000Z`);

    let totalValue = D(0);
    const preparedItems: {
      productId: string;
      sourceStockLotId: string;
      packagingUnitId: string;
      batchCode: string;
      expireDate: Date;
      qty: Prisma.Decimal;
      baseQty: Prisma.Decimal;
      unitCost: Prisma.Decimal;
      subtotalValue: Prisma.Decimal;
    }[] = [];

    for (const line of input.items) {
      const lot = await tx.stockLot.findFirst({
        where: {
          id: line.sourceStockLotId,
          apotekId: ctx.apotek.id,
          warehouseId: fromWh.id,
        },
      });
      if (!lot) {
        throw new AppError(
          404,
          "SOURCE_LOT_NOT_FOUND",
          "Lot sumber tidak ditemukan di gudang asal.",
        );
      }

      const unit = await tx.packagingUnit.findFirst({
        where: { id: line.packagingUnitId, productId: lot.productId },
      });
      if (!unit) {
        throw new AppError(
          400,
          "INVALID_PACKAGING_UNIT",
          "Satuan kemasan tidak sesuai dengan produk lot.",
        );
      }

      const qtyDec = roundQty(D(line.qty));
      const baseQty = roundQty(toBaseQty(qtyDec, unit));
      const subtotalValue = roundMoney(baseQty.mul(D(lot.unitCost)));
      totalValue = roundMoney(totalValue.add(subtotalValue));

      preparedItems.push({
        productId: lot.productId,
        sourceStockLotId: lot.id,
        packagingUnitId: unit.id,
        batchCode: lot.batchCode,
        expireDate: lot.expireDate,
        qty: qtyDec,
        baseQty,
        unitCost: lot.unitCost,
        subtotalValue,
      });
    }

    const created = await tx.stockTransfer.create({
      data: {
        apotekId: ctx.apotek.id,
        code,
        fromWarehouseId: fromWh.id,
        toWarehouseId: toWh.id,
        status: StockTransferStatus.DRAFT,
        transferDate,
        totalValue,
        notes: input.notes ?? null,
        createdByUserId: ctx.userId,
        items: { create: preparedItems },
      },
    });

    if (input.mode === "COMPLETED") {
      await executeTransferStockMove(tx, ctx.apotek.id, created);
    }

    return getTransferDto(tx, created.id);
  });
}

export async function finalizeStockTransfer(
  ctx: ApotekContext,
  id: string,
): Promise<StockTransferDto> {
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<
      {
        id: string;
        code: string;
        fromWarehouseId: string;
        toWarehouseId: string;
        status: StockTransferStatus;
      }[]
    >`
      SELECT "id", "code", "fromWarehouseId", "toWarehouseId", "status"
      FROM "StockTransfer"
      WHERE "id" = ${id} AND "apotekId" = ${ctx.apotek.id}
      FOR UPDATE
    `;
    const row = locked[0];
    if (!row) {
      throw new AppError(404, "TRANSFER_NOT_FOUND", "Dokumen mutasi tidak ditemukan.");
    }
    if (row.status !== StockTransferStatus.DRAFT) {
      throw new AppError(
        409,
        "TRANSFER_NOT_DRAFT",
        `Mutasi ${row.code} sudah berstatus ${row.status}.`,
      );
    }

    await executeTransferStockMove(tx, ctx.apotek.id, row);
    return getTransferDto(tx, row.id);
  });
}

export async function cancelStockTransfer(
  ctx: ApotekContext,
  id: string,
): Promise<StockTransferDto> {
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<
      { id: string; status: StockTransferStatus }[]
    >`
      SELECT "id", "status"
      FROM "StockTransfer"
      WHERE "id" = ${id} AND "apotekId" = ${ctx.apotek.id}
      FOR UPDATE
    `;
    const row = locked[0];
    if (!row) {
      throw new AppError(404, "TRANSFER_NOT_FOUND", "Dokumen mutasi tidak ditemukan.");
    }
    if (row.status !== StockTransferStatus.DRAFT) {
      throw new AppError(
        409,
        "TRANSFER_NOT_DRAFT",
        "Hanya mutasi berstatus DRAFT yang dapat dibatalkan.",
      );
    }

    await tx.stockTransfer.update({
      where: { id: row.id },
      data: { status: StockTransferStatus.CANCELLED },
    });

    return getTransferDto(tx, row.id);
  });
}
