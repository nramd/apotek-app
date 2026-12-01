import "server-only";
import {
  CashTransactionCategory,
  CashTransactionType,
  LedgerReferenceType,
  PaymentChannelId,
  Prisma,
  PurchaseInvoiceStatus,
  ReturnSettlementType,
  StockMutationType,
} from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D, roundMoney, roundQty, toBaseQty } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type { PurchaseReturnInput } from "@/lib/validation/purchasing";
import { resolveCashAccountForChannel } from "@/server/finance/accounts";
import { recordCashMovement } from "@/server/finance/cashbook";
import type {
  PurchaseReturnListItem,
  PurchaseReturnableInvoiceDto,
} from "@/server/purchasing/dto";
import { nextSequence } from "@/server/sequence";

export async function listPurchaseReturns(
  ctx: ApotekContext,
): Promise<PurchaseReturnListItem[]> {
  const rows = await prisma.purchaseReturn.findMany({
    where: { apotekId: ctx.apotek.id },
    orderBy: [{ returnDate: "desc" }, { createdAt: "desc" }],
    take: 100,
    include: {
      purchaseInvoice: { select: { invoiceCode: true } },
      supplier: { select: { name: true } },
      warehouse: { select: { name: true } },
      _count: { select: { items: true } },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    purchaseInvoiceId: r.purchaseInvoiceId,
    invoiceCode: r.purchaseInvoice.invoiceCode,
    supplierName: r.supplier.name,
    warehouseName: r.warehouse.name,
    returnDate: r.returnDate.toISOString().slice(0, 10),
    settlementType: r.settlementType,
    totalValue: r.totalValue.toFixed(2),
    itemCount: r._count.items,
    notes: r.notes,
  }));
}

export async function listReturnablePurchaseInvoices(
  ctx: ApotekContext,
): Promise<PurchaseReturnableInvoiceDto[]> {
  const invoices = await prisma.purchaseInvoice.findMany({
    where: {
      apotekId: ctx.apotek.id,
      status: PurchaseInvoiceStatus.POSTED,
      isVoided: false,
    },
    orderBy: [{ invoiceDate: "desc" }, { createdAt: "desc" }],
    take: 50,
    include: {
      supplier: { select: { name: true } },
      warehouse: { select: { name: true } },
      items: {
        include: {
          product: { select: { name: true } },
          packagingUnit: { select: { label: true, dividend: true, divisor: true } },
          stockLot: { select: { qtyRemaining: true } },
          purchaseReturnItems: { select: { baseQty: true } },
        },
      },
    },
  });

  return invoices
    .map((inv) => ({
      id: inv.id,
      invoiceCode: inv.invoiceCode,
      supplierName: inv.supplier.name,
      warehouseName: inv.warehouse.name,
      invoiceDate: inv.invoiceDate.toISOString().slice(0, 10),
      items: inv.items
        .map((it) => {
          const ratio = D(it.unitDividend).div(D(it.unitDivisor));
          const returnedBase = it.purchaseReturnItems.reduce(
            (acc, r) => acc.add(D(r.baseQty)),
            D(0),
          );
          const remainingInvBase = D(it.baseQty).sub(returnedBase);
          const lotRemaining = it.stockLot ? D(it.stockLot.qtyRemaining) : D(0);
          const maxBaseReturnable = Prisma.Decimal.max(
            D(0),
            Prisma.Decimal.min(remainingInvBase, lotRemaining),
          );
          const qtyReturnable = roundQty(maxBaseReturnable.div(ratio));
          const qtyReturned = roundQty(returnedBase.div(ratio));
          const netUnitValue = roundMoney(D(it.subtotalValue).div(D(it.qty)));

          return {
            purchaseInvoiceItemId: it.id,
            productId: it.productId,
            productName: it.product.name,
            packagingUnitId: it.packagingUnitId,
            packagingUnitLabel: it.packagingUnit.label,
            batchCode: it.batchCode,
            expireDate: it.expireDate.toISOString().slice(0, 10),
            qtyPurchased: it.qty.toFixed(4),
            qtyReturned: qtyReturned.toFixed(4),
            qtyReturnable: qtyReturnable.toFixed(4),
            lotQtyRemaining: lotRemaining.toFixed(4),
            netUnitValue: netUnitValue.toFixed(2),
          };
        })
        .filter((it) => D(it.qtyReturnable).gt(0)),
    }))
    .filter((inv) => inv.items.length > 0);
}

export async function createPurchaseReturn(
  ctx: ApotekContext,
  input: PurchaseReturnInput,
): Promise<PurchaseReturnListItem> {
  const yymmdd = input.returnDate.replace(/-/g, "").slice(2);

  const returnId = await prisma.$transaction(async (tx) => {
    const lockedInvoices = await tx.$queryRaw<
      {
        id: string;
        invoiceCode: string;
        status: PurchaseInvoiceStatus;
        isVoided: boolean;
        supplierId: string;
        warehouseId: string;
      }[]
    >`
      SELECT "id", "invoiceCode", "status", "isVoided", "supplierId", "warehouseId"
      FROM "PurchaseInvoice"
      WHERE "id" = ${input.purchaseInvoiceId} AND "apotekId" = ${ctx.apotek.id}
      FOR UPDATE
    `;

    const invoice = lockedInvoices[0];
    if (!invoice) {
      throw new AppError(404, "PURCHASE_NOT_FOUND", "Faktur pembelian tidak ditemukan.");
    }
    if (invoice.isVoided || invoice.status !== PurchaseInvoiceStatus.POSTED) {
      throw new AppError(
        409,
        "PURCHASE_NOT_RETURNABLE",
        "Hanya faktur pembelian berstatus POSTED (aktif) yang dapat diretur.",
      );
    }

    const invoiceItems = await tx.purchaseInvoiceItem.findMany({
      where: { purchaseInvoiceId: invoice.id },
      include: {
        product: { select: { name: true } },
        stockLot: true,
        purchaseReturnItems: { select: { baseQty: true } },
      },
    });
    const itemMap = new Map(invoiceItems.map((it) => [it.id, it]));

    // Agregasi jika item sama muncul >1 kali di payload
    const aggregatedInput = new Map<string, { qty: Prisma.Decimal; reason: string | null }>();
    for (const raw of input.items) {
      const prev = aggregatedInput.get(raw.purchaseInvoiceItemId);
      const q = roundQty(D(raw.qty));
      aggregatedInput.set(raw.purchaseInvoiceItemId, {
        qty: prev ? roundQty(prev.qty.add(q)) : q,
        reason: raw.reason ?? prev?.reason ?? null,
      });
    }

    const seq = await nextSequence(tx, ctx.apotek.id, `RBL-${yymmdd}`);
    const code = `RBL-${yymmdd}-${String(seq).padStart(3, "0")}`;

    let totalValue = D(0);
    const preparedItems: {
      purchaseInvoiceItemId: string;
      productId: string;
      stockLotId: string;
      packagingUnitId: string;
      qty: Prisma.Decimal;
      baseQty: Prisma.Decimal;
      unitCost: Prisma.Decimal;
      subtotal: Prisma.Decimal;
      reason: string | null;
      productName: string;
    }[] = [];

    for (const [invoiceItemId, entry] of aggregatedInput.entries()) {
      const invItem = itemMap.get(invoiceItemId);
      if (!invItem || !invItem.stockLot) {
        throw new AppError(
          400,
          "INVALID_RETURN_ITEM",
          "Item faktur atau batch stok terkait tidak ditemukan.",
        );
      }

      const baseQty = toBaseQty(entry.qty, {
        dividend: invItem.unitDividend,
        divisor: invItem.unitDivisor,
      });

      const alreadyReturnedBase = invItem.purchaseReturnItems.reduce(
        (acc, r) => acc.add(D(r.baseQty)),
        D(0),
      );
      if (alreadyReturnedBase.add(baseQty).gt(D(invItem.baseQty))) {
        throw new AppError(
          409,
          "RETURN_QTY_EXCEEDED",
          `Kuantitas retur untuk "${invItem.product.name}" melebihi kuantitas faktur tersisa.`,
        );
      }

      const lockedLots = await tx.$queryRaw<
        { id: string; qtyRemaining: Prisma.Decimal; unitCost: Prisma.Decimal }[]
      >`
        SELECT "id", "qtyRemaining", "unitCost"
        FROM "StockLot"
        WHERE "id" = ${invItem.stockLot.id} AND "apotekId" = ${ctx.apotek.id}
        FOR UPDATE
      `;
      const lot = lockedLots[0];
      if (!lot || D(lot.qtyRemaining).lt(baseQty)) {
        throw new AppError(
          409,
          "INSUFFICIENT_LOT_STOCK",
          `Sisa stok batch "${invItem.batchCode}" (${invItem.product.name}) tidak mencukupi untuk diretur.`,
        );
      }

      await tx.stockLot.update({
        where: { id: lot.id },
        data: { qtyRemaining: roundQty(D(lot.qtyRemaining).sub(baseQty)) },
      });

      const unitCost = D(lot.unitCost);
      const subtotal = roundMoney(D(invItem.subtotalValue).div(D(invItem.qty)).mul(entry.qty));
      totalValue = roundMoney(totalValue.add(subtotal));

      preparedItems.push({
        purchaseInvoiceItemId: invItem.id,
        productId: invItem.productId,
        stockLotId: lot.id,
        packagingUnitId: invItem.packagingUnitId,
        qty: entry.qty,
        baseQty,
        unitCost,
        subtotal,
        reason: entry.reason,
        productName: invItem.product.name,
      });
    }

    const ret = await tx.purchaseReturn.create({
      data: {
        apotekId: ctx.apotek.id,
        code,
        purchaseInvoiceId: invoice.id,
        supplierId: invoice.supplierId,
        warehouseId: invoice.warehouseId,
        returnDate: new Date(`${input.returnDate}T00:00:00.000Z`),
        settlementType: input.settlementType,
        totalValue,
        notes: input.notes ?? null,
        createdByUserId: ctx.userId,
        items: {
          create: preparedItems.map((p) => ({
            purchaseInvoiceItemId: p.purchaseInvoiceItemId,
            productId: p.productId,
            stockLotId: p.stockLotId,
            packagingUnitId: p.packagingUnitId,
            qty: p.qty,
            baseQty: p.baseQty,
            unitCost: p.unitCost,
            subtotal: p.subtotal,
            reason: p.reason,
          })),
        },
      },
      select: { id: true },
    });

    for (const p of preparedItems) {
      await tx.stockMutation.create({
        data: {
          apotekId: ctx.apotek.id,
          productId: p.productId,
          warehouseId: invoice.warehouseId,
          stockLotId: p.stockLotId,
          mutationType: StockMutationType.PURCHASE_RETURN_OUT,
          qtyDelta: p.baseQty.neg(),
          unitCost: p.unitCost,
          purchaseInvoiceId: invoice.id,
          purchaseReturnId: ret.id,
          notes: `Retur Pembelian ${code} (${invoice.invoiceCode})`,
        },
      });
    }

    if (totalValue.gt(0)) {
      const returnDateObj = new Date(`${input.returnDate}T00:00:00.000Z`);
      const debitAccount =
        input.settlementType === ReturnSettlementType.CREDIT_NOTE
          ? `liability/payableAccount/suppliers/${invoice.supplierId}`
          : "asset/cash/pettycash";

      await tx.ledgerEntry.createMany({
        data: [
          {
            apotekId: ctx.apotek.id,
            referenceType: LedgerReferenceType.PURCHASE_RETURN,
            purchaseInvoiceId: invoice.id,
            accountPath: debitAccount,
            debit: totalValue,
            credit: D(0),
            notes: `Retur Pembelian ${code} (${input.settlementType})`,
            userCreatedAt: returnDateObj,
          },
          {
            apotekId: ctx.apotek.id,
            referenceType: LedgerReferenceType.PURCHASE_RETURN,
            purchaseInvoiceId: invoice.id,
            accountPath: `asset/inventory/warehouse/${invoice.warehouseId}`,
            debit: D(0),
            credit: totalValue,
            notes: `Persediaan keluar Retur Pembelian ${code}`,
            userCreatedAt: returnDateObj,
          },
        ],
      });

      if (input.settlementType === ReturnSettlementType.CASH) {
        const resolvedAcc = await resolveCashAccountForChannel(
          tx,
          ctx.apotek.id,
          PaymentChannelId.PETTYCASH,
        );
        if (resolvedAcc) {
          await recordCashMovement(tx, {
            apotekId: ctx.apotek.id,
            cashAccountId: resolvedAcc.cashAccountId,
            transactionType: CashTransactionType.IN,
            category: CashTransactionCategory.PURCHASE_RETURN_REFUND,
            amount: totalValue,
            transactionDate: returnDateObj,
            description: `Refund Tunai Retur Pembelian ${code} (${invoice.invoiceCode})`,
            referenceCode: code,
            purchaseInvoiceId: invoice.id,
            createdByUserId: ctx.userId,
          });
        }
      }
    }

    return ret.id;
  });

  const rows = await listPurchaseReturns(ctx);
  return rows.find((r) => r.id === returnId)!;
}
