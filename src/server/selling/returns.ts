import "server-only";
import {
  CashTransactionCategory,
  CashTransactionType,
  LedgerReferenceType,
  PaymentChannelId,
  Prisma,
  ReturnSettlementType,
  StockMutationType,
} from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D, roundMoney, roundQty, toBaseQty } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type { SaleReturnInput } from "@/lib/validation/selling";
import { resolveCashAccountForChannel } from "@/server/finance/accounts";
import { recordCashMovement } from "@/server/finance/cashbook";
import type {
  ReturnableSaleInvoiceDto,
  SaleReturnListItem,
} from "@/server/selling/dto";
import { nextSequence } from "@/server/sequence";

export async function listSaleReturns(
  ctx: ApotekContext,
): Promise<SaleReturnListItem[]> {
  const rows = await prisma.saleReturn.findMany({
    where: { apotekId: ctx.apotek.id },
    orderBy: [{ returnDate: "desc" }, { createdAt: "desc" }],
    take: 100,
    include: {
      saleInvoice: { select: { sysInvoiceCode: true } },
      customer: { select: { name: true } },
      warehouse: { select: { name: true } },
      _count: { select: { items: true } },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    saleInvoiceId: r.saleInvoiceId,
    sysInvoiceCode: r.saleInvoice.sysInvoiceCode,
    customerName: r.customer?.name ?? null,
    warehouseName: r.warehouse.name,
    returnDate: r.returnDate.toISOString().slice(0, 10),
    settlementType: r.settlementType,
    totalRefund: r.totalRefund.toFixed(2),
    totalCogs: r.totalCogs.toFixed(4),
    itemCount: r._count.items,
    notes: r.notes,
  }));
}

export async function listReturnableSaleInvoices(
  ctx: ApotekContext,
): Promise<ReturnableSaleInvoiceDto[]> {
  const invoices = await prisma.saleInvoice.findMany({
    where: { apotekId: ctx.apotek.id, isVoided: false },
    orderBy: [{ userCreatedAt: "desc" }],
    take: 50,
    include: {
      customer: { select: { name: true } },
      warehouse: { select: { name: true } },
      items: {
        include: {
          product: { select: { name: true } },
          packagingUnit: { select: { label: true, dividend: true, divisor: true } },
          saleReturnItems: { select: { baseQty: true } },
        },
      },
    },
  });

  return invoices
    .map((inv) => ({
      id: inv.id,
      sysInvoiceCode: inv.sysInvoiceCode,
      customerName: inv.customer?.name ?? null,
      warehouseName: inv.warehouse.name,
      userCreatedAt: inv.userCreatedAt.toISOString(),
      items: inv.items
        .map((it) => {
          const ratio = D(it.packagingUnit.dividend).div(D(it.packagingUnit.divisor));
          const returnedBase = it.saleReturnItems.reduce(
            (acc, r) => acc.add(D(r.baseQty)),
            D(0),
          );
          const remainingBase = Prisma.Decimal.max(
            D(0),
            D(it.baseQty).sub(returnedBase),
          );
          const qtyReturnable = roundQty(remainingBase.div(ratio));
          const qtyReturned = roundQty(returnedBase.div(ratio));
          const netUnitPrice = roundMoney(D(it.subtotal).div(D(it.qty)));

          return {
            saleItemId: it.id,
            productId: it.productId,
            productName: it.product.name,
            packagingUnitId: it.packagingUnitId,
            packagingUnitLabel: it.packagingUnit.label,
            qtySold: it.qty.toFixed(4),
            qtyReturned: qtyReturned.toFixed(4),
            qtyReturnable: qtyReturnable.toFixed(4),
            netUnitPrice: netUnitPrice.toFixed(2),
          };
        })
        .filter((it) => D(it.qtyReturnable).gt(0)),
    }))
    .filter((inv) => inv.items.length > 0);
}

export async function createSaleReturn(
  ctx: ApotekContext,
  input: SaleReturnInput,
): Promise<SaleReturnListItem> {
  const yymmdd = input.returnDate.replace(/-/g, "").slice(2);

  const returnId = await prisma.$transaction(async (tx) => {
    const lockedInvoices = await tx.$queryRaw<
      {
        id: string;
        sysInvoiceCode: string;
        warehouseId: string;
        customerId: string | null;
        isVoided: boolean;
      }[]
    >`
      SELECT "id", "sysInvoiceCode", "warehouseId", "customerId", "isVoided"
      FROM "SaleInvoice"
      WHERE "id" = ${input.saleInvoiceId} AND "apotekId" = ${ctx.apotek.id}
      FOR UPDATE
    `;

    const invoice = lockedInvoices[0];
    if (!invoice) {
      throw new AppError(404, "SALE_NOT_FOUND", "Struk penjualan tidak ditemukan.");
    }
    if (invoice.isVoided) {
      throw new AppError(
        409,
        "SALE_VOIDED",
        "Struk penjualan yang sudah di-VOID tidak dapat diretur.",
      );
    }

    const [saleItems, saleMutations] = await Promise.all([
      tx.saleItem.findMany({
        where: { saleInvoiceId: invoice.id },
        include: {
          product: { select: { name: true } },
          packagingUnit: { select: { dividend: true, divisor: true } },
          saleReturnItems: { select: { baseQty: true } },
        },
      }),
      tx.stockMutation.findMany({
        where: {
          saleInvoiceId: invoice.id,
          apotekId: ctx.apotek.id,
          mutationType: {
            in: [StockMutationType.SALE_OUT, StockMutationType.PRESCRIPTION_OUT],
          },
        },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    const itemMap = new Map(saleItems.map((it) => [it.id, it]));

    const aggregated = new Map<string, { qty: Prisma.Decimal; reason: string | null }>();
    for (const raw of input.items) {
      const prev = aggregated.get(raw.saleItemId);
      const q = roundQty(D(raw.qty));
      aggregated.set(raw.saleItemId, {
        qty: prev ? roundQty(prev.qty.add(q)) : q,
        reason: raw.reason ?? prev?.reason ?? null,
      });
    }

    const seq = await nextSequence(tx, ctx.apotek.id, `RJL-${yymmdd}`);
    const code = `RJL-${yymmdd}-${String(seq).padStart(3, "0")}`;

    let totalRefund = D(0);
    let totalCogs = D(0);

    const preparedItems: {
      saleItemId: string;
      productId: string;
      stockLotId: string;
      packagingUnitId: string;
      qty: Prisma.Decimal;
      baseQty: Prisma.Decimal;
      unitSellPrice: Prisma.Decimal;
      subtotalRefund: Prisma.Decimal;
      unitCost: Prisma.Decimal;
      cogsTotal: Prisma.Decimal;
      reason: string | null;
    }[] = [];

    for (const [saleItemId, entry] of aggregated.entries()) {
      const sItem = itemMap.get(saleItemId);
      if (!sItem) {
        throw new AppError(400, "INVALID_SALE_ITEM", "Item struk penjualan tidak ditemukan.");
      }

      const baseQty = toBaseQty(entry.qty, sItem.packagingUnit);
      const returnedBase = sItem.saleReturnItems.reduce(
        (acc, r) => acc.add(D(r.baseQty)),
        D(0),
      );
      if (returnedBase.add(baseQty).gt(D(sItem.baseQty))) {
        throw new AppError(
          409,
          "RETURN_QTY_EXCEEDED",
          `Kuantitas retur untuk "${sItem.product.name}" melebihi kuantitas terjual.`,
        );
      }

      const sourceMutation = saleMutations.find(
        (m) => m.productId === sItem.productId,
      );
      let targetLotId = sourceMutation?.stockLotId ?? null;
      if (!targetLotId) {
        const fallbackLot = await tx.stockLot.findFirst({
          where: {
            apotekId: ctx.apotek.id,
            productId: sItem.productId,
            warehouseId: invoice.warehouseId,
          },
          orderBy: { suppliedAt: "desc" },
          select: { id: true },
        });
        targetLotId = fallbackLot?.id ?? null;
      }

      if (!targetLotId) {
        throw new AppError(
          409,
          "STOCK_LOT_NOT_FOUND",
          `Batch stok asal untuk "${sItem.product.name}" tidak ditemukan.`,
        );
      }

      const lockedLots = await tx.$queryRaw<
        { id: string; qtyRemaining: Prisma.Decimal; unitCost: Prisma.Decimal }[]
      >`
        SELECT "id", "qtyRemaining", "unitCost"
        FROM "StockLot"
        WHERE "id" = ${targetLotId} AND "apotekId" = ${ctx.apotek.id}
        FOR UPDATE
      `;
      const lot = lockedLots[0];
      if (!lot) {
        throw new AppError(404, "STOCK_LOT_NOT_FOUND", "Batch stok tidak ditemukan.");
      }

      await tx.stockLot.update({
        where: { id: lot.id },
        data: { qtyRemaining: roundQty(D(lot.qtyRemaining).add(baseQty)) },
      });

      const unitSellPrice = roundMoney(D(sItem.subtotal).div(D(sItem.qty)));
      const subtotalRefund = roundMoney(unitSellPrice.mul(entry.qty));
      const unitCost = D(lot.unitCost);
      const cogsTotal = roundQty(baseQty.mul(unitCost));

      totalRefund = roundMoney(totalRefund.add(subtotalRefund));
      totalCogs = roundQty(totalCogs.add(cogsTotal));

      preparedItems.push({
        saleItemId: sItem.id,
        productId: sItem.productId,
        stockLotId: lot.id,
        packagingUnitId: sItem.packagingUnitId,
        qty: entry.qty,
        baseQty,
        unitSellPrice,
        subtotalRefund,
        unitCost,
        cogsTotal,
        reason: entry.reason,
      });
    }

    const ret = await tx.saleReturn.create({
      data: {
        apotekId: ctx.apotek.id,
        code,
        saleInvoiceId: invoice.id,
        warehouseId: invoice.warehouseId,
        customerId: invoice.customerId,
        returnDate: new Date(`${input.returnDate}T00:00:00.000Z`),
        settlementType: input.settlementType,
        totalRefund,
        totalCogs,
        notes: input.notes ?? null,
        createdByUserId: ctx.userId,
        items: {
          create: preparedItems.map((p) => ({
            saleItemId: p.saleItemId,
            productId: p.productId,
            stockLotId: p.stockLotId,
            packagingUnitId: p.packagingUnitId,
            qty: p.qty,
            baseQty: p.baseQty,
            unitSellPrice: p.unitSellPrice,
            subtotalRefund: p.subtotalRefund,
            cogsTotal: p.cogsTotal,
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
          mutationType: StockMutationType.SALE_RETURN_IN,
          qtyDelta: p.baseQty,
          unitCost: p.unitCost,
          priceSell: p.unitSellPrice,
          saleInvoiceId: invoice.id,
          saleReturnId: ret.id,
          notes: `Retur Penjualan ${code} (${invoice.sysInvoiceCode})`,
        },
      });
    }

    const returnDateObj = new Date(`${input.returnDate}T00:00:00.000Z`);
    const ledgerEntries: Prisma.LedgerEntryCreateManyInput[] = [];
    if (totalRefund.gt(0)) {
      const creditAccount =
        input.settlementType === ReturnSettlementType.CREDIT_NOTE
          ? "asset/receivable/customer"
          : "asset/cash/pettycash";
      ledgerEntries.push(
        {
          apotekId: ctx.apotek.id,
          referenceType: LedgerReferenceType.SALE_RETURN,
          saleInvoiceId: invoice.id,
          accountPath: "revenue/sales_return",
          debit: totalRefund,
          credit: D(0),
          notes: `Retur Penjualan ${code} (${input.settlementType})`,
          userCreatedAt: returnDateObj,
        },
        {
          apotekId: ctx.apotek.id,
          referenceType: LedgerReferenceType.SALE_RETURN,
          saleInvoiceId: invoice.id,
          accountPath: creditAccount,
          debit: D(0),
          credit: totalRefund,
          notes: `Refund Retur Penjualan ${code}`,
          userCreatedAt: returnDateObj,
        },
      );
    }

    const cogsMoney = roundMoney(totalCogs);
    if (cogsMoney.gt(0)) {
      ledgerEntries.push(
        {
          apotekId: ctx.apotek.id,
          referenceType: LedgerReferenceType.SALE_RETURN,
          saleInvoiceId: invoice.id,
          accountPath: `asset/inventory/warehouse/${invoice.warehouseId}`,
          debit: cogsMoney,
          credit: D(0),
          notes: `Pemulihan persediaan Retur Penjualan ${code}`,
          userCreatedAt: returnDateObj,
        },
        {
          apotekId: ctx.apotek.id,
          referenceType: LedgerReferenceType.SALE_RETURN,
          saleInvoiceId: invoice.id,
          accountPath: "expense/cogs",
          debit: D(0),
          credit: cogsMoney,
          notes: `Pembalik HPP Retur Penjualan ${code}`,
          userCreatedAt: returnDateObj,
        },
      );
    }

    if (ledgerEntries.length > 0) {
      await tx.ledgerEntry.createMany({ data: ledgerEntries });
    }

    if (
      input.settlementType === ReturnSettlementType.CASH &&
      totalRefund.gt(0)
    ) {
      const resolvedAcc = await resolveCashAccountForChannel(
        tx,
        ctx.apotek.id,
        PaymentChannelId.PETTYCASH,
      );
      if (resolvedAcc) {
        await recordCashMovement(tx, {
          apotekId: ctx.apotek.id,
          cashAccountId: resolvedAcc.cashAccountId,
          transactionType: CashTransactionType.OUT,
          category: CashTransactionCategory.SALE_RETURN_REFUND,
          amount: totalRefund,
          transactionDate: returnDateObj,
          description: `Refund Tunai Retur Penjualan ${code} (${invoice.sysInvoiceCode})`,
          referenceCode: code,
          saleInvoiceId: invoice.id,
          createdByUserId: ctx.userId,
        });
      }
    }

    return ret.id;
  });

  const rows = await listSaleReturns(ctx);
  return rows.find((r) => r.id === returnId)!;
}
