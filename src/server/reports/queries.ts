import "server-only";
import {
  CashTransactionCategory,
  DrugClassification,
  PurchaseInvoiceStatus,
  PurchaseOrderStatus,
  StockMutationType,
} from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { D, roundMoney, roundQty } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";

export type SalesProfitReport = {
  from: string;
  to: string;
  transactionCount: number;
  grossRevenue: string;
  totalCogs: string;
  grossProfit: string;
  marginPercent: string;
  totalPurchasing: string;
  rows: {
    id: string;
    sysInvoiceCode: string;
    userCreatedAt: string;
    customerName: string | null;
    grandTotal: string;
    cogsTotal: string;
    grossProfit: string;
  }[];
};

export type StockAndEdReport = {
  daysThreshold: number;
  lowStockProducts: {
    id: string;
    name: string;
    sku: string | null;
    stockMinimum: number;
    stockTotal: string;
    unitLabel: string;
  }[];
  expiringLots: {
    id: string;
    productId: string;
    productName: string;
    batchCode: string;
    warehouseName: string;
    expireDate: string;
    daysLeft: number;
    qtyRemaining: string;
    unitLabel: string;
    unitCost: string;
  }[];
};

export type SipnapReportRow = {
  id: string;
  date: string;
  productName: string;
  drugClassification: DrugClassification;
  mutationType: string;
  qtyDelta: string;
  unitLabel: string;
  batchCode: string;
  expireDate: string;
  documentCode: string;
  customerName: string | null;
  customerAddress: string | null;
  physicianName: string | null;
  physicianAddress: string | null;
  physicianSip: string | null;
  notes: string | null;
};

export async function getSalesProfitReport(
  ctx: ApotekContext,
  fromDate: string,
  toDate: string,
): Promise<SalesProfitReport> {
  const start = new Date(`${fromDate}T00:00:00.000+07:00`);
  const end = new Date(`${toDate}T23:59:59.999+07:00`);

  const [sales, purchases] = await Promise.all([
    prisma.saleInvoice.findMany({
      where: {
        apotekId: ctx.apotek.id,
        isVoided: false,
        userCreatedAt: { gte: start, lte: end },
      },
      orderBy: { userCreatedAt: "desc" },
      include: {
        customer: { select: { name: true } },
        items: { select: { cogsTotal: true } },
      },
    }),
    prisma.purchaseInvoice.aggregate({
      where: {
        apotekId: ctx.apotek.id,
        isVoided: false,
        invoiceDate: { gte: start, lte: end },
      },
      _sum: { grandTotal: true },
    }),
  ]);

  let grossRevenue = D(0);
  let totalCogs = D(0);

  const rows = sales.map((s) => {
    const rev = D(s.grandTotal);
    const cogs = s.items.reduce((acc, i) => acc.add(D(i.cogsTotal)), D(0));
    const profit = roundMoney(rev.sub(cogs));

    grossRevenue = roundMoney(grossRevenue.add(rev));
    totalCogs = roundMoney(totalCogs.add(cogs));

    return {
      id: s.id,
      sysInvoiceCode: s.sysInvoiceCode,
      userCreatedAt: s.userCreatedAt.toISOString(),
      customerName: s.customer?.name ?? null,
      grandTotal: rev.toFixed(2),
      cogsTotal: cogs.toFixed(4),
      grossProfit: profit.toFixed(2),
    };
  });

  const grossProfit = roundMoney(grossRevenue.sub(totalCogs));
  const marginPercent = grossRevenue.gt(0)
    ? grossProfit.div(grossRevenue).mul(100).toFixed(2)
    : "0.00";

  return {
    from: fromDate,
    to: toDate,
    transactionCount: sales.length,
    grossRevenue: grossRevenue.toFixed(2),
    totalCogs: roundMoney(totalCogs).toFixed(2),
    grossProfit: grossProfit.toFixed(2),
    marginPercent,
    totalPurchasing: D(purchases._sum.grandTotal ?? 0).toFixed(2),
    rows,
  };
}

export async function getStockAndEdReport(
  ctx: ApotekContext,
  daysThreshold = 90,
): Promise<StockAndEdReport> {
  const now = new Date();
  const limitDate = new Date(
    now.getTime() + daysThreshold * 24 * 60 * 60 * 1000,
  );

  const [products, lotSums, expiringLots] = await Promise.all([
    prisma.product.findMany({
      where: { apotekId: ctx.apotek.id, deletedAt: null },
      orderBy: { name: "asc" },
      include: {
        packagingUnits: {
          where: { isDefault: true },
          select: { label: true },
        },
      },
    }),
    prisma.stockLot.groupBy({
      by: ["productId"],
      where: { apotekId: ctx.apotek.id, qtyRemaining: { gt: 0 } },
      _sum: { qtyRemaining: true },
    }),
    prisma.stockLot.findMany({
      where: {
        apotekId: ctx.apotek.id,
        qtyRemaining: { gt: 0 },
        expireDate: { lte: limitDate },
      },
      orderBy: { expireDate: "asc" },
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
    }),
  ]);

  const sumMap = new Map(
    lotSums.map((l) => [l.productId, D(l._sum.qtyRemaining ?? 0)]),
  );

  const lowStockProducts = products
    .filter((p) => (sumMap.get(p.id) ?? D(0)).lte(p.stockMinimum))
    .map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      stockMinimum: p.stockMinimum,
      stockTotal: (sumMap.get(p.id) ?? D(0)).toFixed(2),
      unitLabel: p.packagingUnits[0]?.label ?? "Unit",
    }));

  return {
    daysThreshold,
    lowStockProducts,
    expiringLots: expiringLots.map((lot) => {
      const daysLeft = Math.ceil(
        (lot.expireDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
      );
      return {
        id: lot.id,
        productId: lot.productId,
        productName: lot.product.name,
        batchCode: lot.batchCode,
        warehouseName: lot.warehouse.name,
        expireDate: lot.expireDate.toISOString().slice(0, 10),
        daysLeft,
        qtyRemaining: lot.qtyRemaining.toFixed(2),
        unitLabel: lot.product.packagingUnits[0]?.label ?? "Unit",
        unitCost: lot.unitCost.toFixed(2),
      };
    }),
  };
}

export async function getSipnapReport(
  ctx: ApotekContext,
  fromDate: string,
  toDate: string,
  classification?: "NARKOTIKA" | "PSIKOTROPIKA",
): Promise<SipnapReportRow[]> {
  const start = new Date(`${fromDate}T00:00:00.000+07:00`);
  const end = new Date(`${toDate}T23:59:59.999+07:00`);

  const targetClassifications = classification
    ? [classification]
    : [DrugClassification.NARKOTIKA, DrugClassification.PSIKOTROPIKA];

  const mutations = await prisma.stockMutation.findMany({
    where: {
      apotekId: ctx.apotek.id,
      createdAt: { gte: start, lte: end },
      product: {
        drugClassification: { in: targetClassifications },
      },
    },
    orderBy: { createdAt: "desc" },
    include: {
      product: {
        select: {
          name: true,
          drugClassification: true,
          packagingUnits: {
            where: { isDefault: true },
            select: { label: true },
          },
        },
      },
      stockLot: { select: { batchCode: true, expireDate: true } },
      purchaseInvoice: { select: { invoiceCode: true } },
      saleInvoice: {
        select: {
          sysInvoiceCode: true,
          customer: { select: { name: true, address: true } },
          physician: {
            select: {
              name: true,
              address: true,
              physicianProfile: { select: { sip: true } },
            },
          },
        },
      },
      prescription: {
        select: {
          prescriptionCode: true,
          customer: { select: { name: true, address: true } },
          physician: {
            select: {
              name: true,
              address: true,
              physicianProfile: { select: { sip: true } },
            },
          },
        },
      },
    },
  });

  return mutations.map((m) => {
    const customer = m.prescription?.customer ?? m.saleInvoice?.customer ?? null;
    const physician =
      m.prescription?.physician ?? m.saleInvoice?.physician ?? null;

    const documentCode =
      m.prescription?.prescriptionCode ??
      m.saleInvoice?.sysInvoiceCode ??
      m.purchaseInvoice?.invoiceCode ??
      "-";

    return {
      id: m.id,
      date: m.createdAt.toISOString(),
      productName: m.product.name,
      drugClassification: m.product.drugClassification,
      mutationType: m.mutationType,
      qtyDelta: m.qtyDelta.toFixed(4),
      unitLabel: m.product.packagingUnits[0]?.label ?? "Unit",
      batchCode: m.stockLot.batchCode,
      expireDate: m.stockLot.expireDate.toISOString().slice(0, 10),
      documentCode,
      customerName: customer?.name ?? null,
      customerAddress: customer?.address ?? null,
      physicianName: physician?.name ?? null,
      physicianAddress: physician?.address ?? null,
      physicianSip: physician?.physicianProfile?.sip ?? null,
      notes: m.notes,
    };
  });
}

export type FinancialProfitLossReport = {
  from: string;
  to: string;
  transactionCount: number;
  grossSalesRevenue: string;
  invoiceAndVoucherDiscount: string;
  salesReturnTotal: string;
  netSalesRevenue: string;
  totalCogs: string;
  returnedCogs: string;
  netCogs: string;
  grossProfit: string;
  grossMarginPercent: string;
  otherIncome: string;
  operatingExpenses: string;
  mdrFees: string;
  expiredDisposalLoss: string;
  netProfit: string;
  netMarginPercent: string;
  expenseBreakdown: {
    category: string;
    totalAmount: string;
    count: number;
  }[];
};

export async function getFinancialProfitLossReport(
  ctx: ApotekContext,
  fromDate: string,
  toDate: string,
): Promise<FinancialProfitLossReport> {
  const start = new Date(`${fromDate}T00:00:00.000+07:00`);
  const end = new Date(`${toDate}T23:59:59.999+07:00`);
  const startDateOnly = new Date(`${fromDate}T00:00:00.000Z`);
  const endDateOnly = new Date(`${toDate}T23:59:59.999Z`);

  const [sales, saleReturns, cashTxs, disposals] = await Promise.all([
    prisma.saleInvoice.findMany({
      where: {
        apotekId: ctx.apotek.id,
        isVoided: false,
        userCreatedAt: { gte: start, lte: end },
      },
      select: {
        grandTotal: true,
        priceDiscount: true,
        voucherDiscount: true,
        items: { select: { cogsTotal: true, subtotalDiscount: true } },
      },
    }),
    prisma.saleReturn.findMany({
      where: {
        apotekId: ctx.apotek.id,
        returnDate: { gte: startDateOnly, lte: endDateOnly },
      },
      select: { totalRefund: true, totalCogs: true },
    }),
    prisma.cashTransaction.findMany({
      where: {
        apotekId: ctx.apotek.id,
        transactionDate: { gte: start, lte: end },
      },
      select: {
        category: true,
        amount: true,
        mdrFee: true,
        expenseCategory: true,
      },
    }),
    prisma.stockMutation.findMany({
      where: {
        apotekId: ctx.apotek.id,
        mutationType: StockMutationType.EXPIRED_DISPOSAL,
        createdAt: { gte: start, lte: end },
      },
      select: { qtyDelta: true, unitCost: true },
    }),
  ]);

  let netInvoicesSum = D(0);
  let totalCogs = D(0);
  let invoiceAndVoucherDiscount = D(0);

  for (const s of sales) {
    netInvoicesSum = roundMoney(netInvoicesSum.add(D(s.grandTotal)));
    const invCogs = s.items.reduce((acc, it) => acc.add(D(it.cogsTotal)), D(0));
    const itemDisc = s.items.reduce(
      (acc, it) => acc.add(D(it.subtotalDiscount)),
      D(0),
    );
    totalCogs = totalCogs.add(invCogs);
    invoiceAndVoucherDiscount = roundMoney(
      invoiceAndVoucherDiscount
        .add(D(s.priceDiscount))
        .add(D(s.voucherDiscount))
        .add(itemDisc),
    );
  }

  const grossSalesRevenue = roundMoney(
    netInvoicesSum.add(invoiceAndVoucherDiscount),
  );
  const salesReturnTotal = saleReturns.reduce(
    (acc, r) => roundMoney(acc.add(D(r.totalRefund))),
    D(0),
  );
  const returnedCogs = saleReturns.reduce(
    (acc, r) => acc.add(D(r.totalCogs)),
    D(0),
  );

  const netSalesRevenue = roundMoney(netInvoicesSum.sub(salesReturnTotal));
  const netCogs = roundMoney(totalCogs.sub(returnedCogs));
  const grossProfit = roundMoney(netSalesRevenue.sub(netCogs));
  const grossMarginPercent = netSalesRevenue.gt(0)
    ? roundMoney(grossProfit.div(netSalesRevenue).mul(100)).toFixed(2)
    : "0.00";

  let otherIncome = D(0);
  let operatingExpenses = D(0);
  let mdrFees = D(0);
  const expCatMap = new Map<
    string,
    { totalAmount: ReturnType<typeof D>; count: number }
  >();

  for (const tx of cashTxs) {
    mdrFees = roundMoney(mdrFees.add(D(tx.mdrFee)));
    if (tx.category === CashTransactionCategory.OTHER_INCOME) {
      otherIncome = roundMoney(otherIncome.add(D(tx.amount)));
    } else if (tx.category === CashTransactionCategory.OPERATING_EXPENSE) {
      operatingExpenses = roundMoney(operatingExpenses.add(D(tx.amount)));
      const catName = tx.expenseCategory?.trim() || "Beban Operasional Umum";
      const entry = expCatMap.get(catName) ?? { totalAmount: D(0), count: 0 };
      entry.totalAmount = roundMoney(entry.totalAmount.add(D(tx.amount)));
      entry.count += 1;
      expCatMap.set(catName, entry);
    }
  }

  const expiredDisposalLoss = disposals.reduce(
    (acc, m) => roundMoney(acc.add(D(m.qtyDelta).abs().mul(D(m.unitCost)))),
    D(0),
  );

  const netProfit = roundMoney(
    grossProfit
      .add(otherIncome)
      .sub(operatingExpenses)
      .sub(mdrFees)
      .sub(expiredDisposalLoss),
  );
  const netMarginPercent = netSalesRevenue.gt(0)
    ? roundMoney(netProfit.div(netSalesRevenue).mul(100)).toFixed(2)
    : "0.00";

  return {
    from: fromDate,
    to: toDate,
    transactionCount: sales.length,
    grossSalesRevenue: grossSalesRevenue.toFixed(2),
    invoiceAndVoucherDiscount: invoiceAndVoucherDiscount.toFixed(2),
    salesReturnTotal: salesReturnTotal.toFixed(2),
    netSalesRevenue: netSalesRevenue.toFixed(2),
    totalCogs: roundMoney(totalCogs).toFixed(2),
    returnedCogs: roundMoney(returnedCogs).toFixed(2),
    netCogs: netCogs.toFixed(2),
    grossProfit: grossProfit.toFixed(2),
    grossMarginPercent,
    otherIncome: otherIncome.toFixed(2),
    operatingExpenses: operatingExpenses.toFixed(2),
    mdrFees: mdrFees.toFixed(2),
    expiredDisposalLoss: expiredDisposalLoss.toFixed(2),
    netProfit: netProfit.toFixed(2),
    netMarginPercent,
    expenseBreakdown: Array.from(expCatMap.entries())
      .map(([category, v]) => ({
        category,
        totalAmount: v.totalAmount.toFixed(2),
        count: v.count,
      }))
      .sort((a, b) => D(b.totalAmount).cmp(D(a.totalAmount))),
  };
}

export type PurchaseReportDto = {
  from: string;
  to: string;
  invoiceCount: number;
  totalPurchasing: string;
  cashPurchasing: string;
  creditPurchasing: string;
  totalTax: string;
  rows: {
    id: string;
    invoiceCode: string;
    invoiceDate: string;
    supplierName: string;
    warehouseName: string;
    paymentMethod: string;
    taxAmount: string;
    grandTotal: string;
    itemCount: number;
  }[];
};

export async function getPurchaseReport(
  ctx: ApotekContext,
  fromDate: string,
  toDate: string,
): Promise<PurchaseReportDto> {
  const start = new Date(`${fromDate}T00:00:00.000+07:00`);
  const end = new Date(`${toDate}T23:59:59.999+07:00`);

  const invoices = await prisma.purchaseInvoice.findMany({
    where: {
      apotekId: ctx.apotek.id,
      status: PurchaseInvoiceStatus.POSTED,
      isVoided: false,
      invoiceDate: { gte: start, lte: end },
    },
    orderBy: [{ invoiceDate: "desc" }, { createdAt: "desc" }],
    include: {
      supplier: { select: { name: true } },
      warehouse: { select: { name: true } },
      taxes: { select: { taxValue: true } },
      _count: { select: { items: true } },
    },
  });

  let totalPurchasing = D(0);
  let cashPurchasing = D(0);
  let creditPurchasing = D(0);
  let totalTax = D(0);

  const rows = invoices.map((inv) => {
    const gt = D(inv.grandTotal);
    const invTax = roundMoney(
      inv.taxes.reduce((acc, t) => acc.add(D(t.taxValue)), D(0)),
    );
    totalPurchasing = roundMoney(totalPurchasing.add(gt));
    totalTax = roundMoney(totalTax.add(invTax));
    if (inv.paymentMethod === "KREDIT") {
      creditPurchasing = roundMoney(creditPurchasing.add(gt));
    } else {
      cashPurchasing = roundMoney(cashPurchasing.add(gt));
    }
    return {
      id: inv.id,
      invoiceCode: inv.invoiceCode,
      invoiceDate: inv.invoiceDate.toISOString().slice(0, 10),
      supplierName: inv.supplier.name,
      warehouseName: inv.warehouse.name,
      paymentMethod: inv.paymentMethod,
      taxAmount: invTax.toFixed(2),
      grandTotal: gt.toFixed(2),
      itemCount: inv._count.items,
    };
  });

  return {
    from: fromDate,
    to: toDate,
    invoiceCount: invoices.length,
    totalPurchasing: totalPurchasing.toFixed(2),
    cashPurchasing: cashPurchasing.toFixed(2),
    creditPurchasing: creditPurchasing.toFixed(2),
    totalTax: totalTax.toFixed(2),
    rows,
  };
}

export type StockCardSummaryRow = {
  productId: string;
  productName: string;
  sku: string | null;
  unitLabel: string;
  openingQty: string;
  qtyIn: string;
  qtyOut: string;
  closingQty: string;
  currentStockQty: string;
};

export type StockCardLedgerRow = {
  id: string;
  createdAt: string;
  warehouseName: string;
  mutationType: StockMutationType;
  batchCode: string;
  expireDate: string;
  documentCode: string;
  balanceBefore: string;
  qtyDelta: string;
  balanceAfter: string;
  unitCost: string;
  notes: string | null;
};

export type StockCardReportDto = {
  from: string;
  to: string;
  warehouseId: string | null;
  productId: string | null;
  summaryRows: StockCardSummaryRow[];
  ledgerRows: StockCardLedgerRow[];
  warehouses: { id: string; name: string }[];
  products: { id: string; name: string; sku: string | null }[];
};

export async function getStockCardReport(
  ctx: ApotekContext,
  params: {
    from: string;
    to: string;
    warehouseId?: string | null;
    productId?: string | null;
  },
): Promise<StockCardReportDto> {
  const start = new Date(`${params.from}T00:00:00.000+07:00`);
  const end = new Date(`${params.to}T23:59:59.999+07:00`);
  const warehouseFilter = params.warehouseId?.trim() || null;
  const productFilter = params.productId?.trim() || null;

  const [warehouses, products, lotSums, postEndSums, periodMutations] =
    await Promise.all([
      prisma.warehouse.findMany({
        where: { apotekId: ctx.apotek.id, isActive: true },
        orderBy: [{ isDefault: "desc" }, { name: "asc" }],
        select: { id: true, name: true },
      }),
      prisma.product.findMany({
        where: { apotekId: ctx.apotek.id, deletedAt: null },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          sku: true,
          packagingUnits: {
            where: { isDefault: true },
            select: { label: true },
          },
        },
      }),
      prisma.stockLot.groupBy({
        by: ["productId"],
        where: {
          apotekId: ctx.apotek.id,
          ...(warehouseFilter ? { warehouseId: warehouseFilter } : {}),
        },
        _sum: { qtyRemaining: true },
      }),
      prisma.stockMutation.groupBy({
        by: ["productId"],
        where: {
          apotekId: ctx.apotek.id,
          ...(warehouseFilter ? { warehouseId: warehouseFilter } : {}),
          createdAt: { gt: end },
        },
        _sum: { qtyDelta: true },
      }),
      prisma.stockMutation.findMany({
        where: {
          apotekId: ctx.apotek.id,
          ...(warehouseFilter ? { warehouseId: warehouseFilter } : {}),
          createdAt: { gte: start, lte: end },
        },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        include: {
          warehouse: { select: { name: true } },
          stockLot: { select: { batchCode: true, expireDate: true } },
          saleInvoice: { select: { sysInvoiceCode: true } },
          purchaseInvoice: { select: { invoiceCode: true } },
          prescription: { select: { prescriptionCode: true } },
          purchaseReturn: { select: { code: true } },
          saleReturn: { select: { code: true } },
        },
      }),
    ]);

  const currentMap = new Map(
    lotSums.map((l) => [l.productId, roundQty(D(l._sum.qtyRemaining ?? 0))]),
  );
  const postMap = new Map(
    postEndSums.map((m) => [m.productId, roundQty(D(m._sum.qtyDelta ?? 0))]),
  );

  const inMap = new Map<string, ReturnType<typeof D>>();
  const outMap = new Map<string, ReturnType<typeof D>>();
  for (const m of periodMutations) {
    const delta = D(m.qtyDelta);
    if (delta.gt(0)) {
      inMap.set(m.productId, roundQty((inMap.get(m.productId) ?? D(0)).add(delta)));
    } else if (delta.lt(0)) {
      outMap.set(
        m.productId,
        roundQty((outMap.get(m.productId) ?? D(0)).add(delta.abs())),
      );
    }
  }

  const summaryRows: StockCardSummaryRow[] = products.map((p) => {
    const current = currentMap.get(p.id) ?? D(0);
    const postDelta = postMap.get(p.id) ?? D(0);
    const closing = roundQty(current.sub(postDelta));
    const qtyIn = inMap.get(p.id) ?? D(0);
    const qtyOut = outMap.get(p.id) ?? D(0);
    const opening = roundQty(closing.sub(qtyIn).add(qtyOut));

    return {
      productId: p.id,
      productName: p.name,
      sku: p.sku,
      unitLabel: p.packagingUnits[0]?.label ?? "Unit",
      openingQty: opening.toFixed(4),
      qtyIn: qtyIn.toFixed(4),
      qtyOut: qtyOut.toFixed(4),
      closingQty: closing.toFixed(4),
      currentStockQty: current.toFixed(4),
    };
  });

  const ledgerRows: StockCardLedgerRow[] = [];
  if (productFilter) {
    const targetSummary = summaryRows.find((r) => r.productId === productFilter);
    let running = targetSummary ? D(targetSummary.openingQty) : D(0);
    for (const m of periodMutations) {
      if (m.productId !== productFilter) continue;
      const before = roundQty(running);
      const after = roundQty(before.add(D(m.qtyDelta)));
      running = after;

      const documentCode =
        m.saleInvoice?.sysInvoiceCode ??
        m.purchaseInvoice?.invoiceCode ??
        m.prescription?.prescriptionCode ??
        m.purchaseReturn?.code ??
        m.saleReturn?.code ??
        m.mutationType;

      ledgerRows.push({
        id: m.id,
        createdAt: m.createdAt.toISOString(),
        warehouseName: m.warehouse.name,
        mutationType: m.mutationType,
        batchCode: m.stockLot.batchCode,
        expireDate: m.stockLot.expireDate.toISOString().slice(0, 10),
        documentCode,
        balanceBefore: before.toFixed(4),
        qtyDelta: roundQty(D(m.qtyDelta)).toFixed(4),
        balanceAfter: after.toFixed(4),
        unitCost: m.unitCost.toFixed(4),
        notes: m.notes,
      });
    }
  }

  return {
    from: params.from,
    to: params.to,
    warehouseId: warehouseFilter,
    productId: productFilter,
    summaryRows,
    ledgerRows,
    warehouses,
    products: products.map((p) => ({ id: p.id, name: p.name, sku: p.sku })),
  };
}

export type ReportOperationalSnapshot = {
  totalStockAssetValue: string;
  activeBatchCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  expiring90DaysCount: number;
  expiring90DaysValue: string;
  openPoCount: number;
};

export async function getReportOperationalSnapshot(
  ctx: ApotekContext,
): Promise<ReportOperationalSnapshot> {
  const now = new Date();
  const in90Days = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);

  const [products, activeLots, openPoCount] = await Promise.all([
    prisma.product.findMany({
      where: { apotekId: ctx.apotek.id, deletedAt: null },
      select: { id: true, stockMinimum: true },
    }),
    prisma.stockLot.findMany({
      where: { apotekId: ctx.apotek.id, qtyRemaining: { gt: 0 } },
      select: {
        productId: true,
        qtyRemaining: true,
        unitCost: true,
        expireDate: true,
      },
    }),
    prisma.purchaseOrder.count({
      where: {
        apotekId: ctx.apotek.id,
        status: {
          in: [PurchaseOrderStatus.SENT, PurchaseOrderStatus.PARTIAL_RECEIVED],
        },
      },
    }),
  ]);

  let totalStockAssetValue = D(0);
  let expiring90DaysCount = 0;
  let expiring90DaysValue = D(0);
  const qtyByProduct = new Map<string, ReturnType<typeof D>>();

  for (const lot of activeLots) {
    const qty = D(lot.qtyRemaining);
    const val = roundMoney(qty.mul(D(lot.unitCost)));
    totalStockAssetValue = roundMoney(totalStockAssetValue.add(val));
    qtyByProduct.set(
      lot.productId,
      roundQty((qtyByProduct.get(lot.productId) ?? D(0)).add(qty)),
    );
    if (lot.expireDate <= in90Days) {
      expiring90DaysCount += 1;
      expiring90DaysValue = roundMoney(expiring90DaysValue.add(val));
    }
  }

  let lowStockCount = 0;
  let outOfStockCount = 0;
  for (const p of products) {
    const stock = qtyByProduct.get(p.id) ?? D(0);
    if (stock.eq(0)) {
      outOfStockCount += 1;
    }
    if (stock.lte(p.stockMinimum)) {
      lowStockCount += 1;
    }
  }

  return {
    totalStockAssetValue: totalStockAssetValue.toFixed(2),
    activeBatchCount: activeLots.length,
    lowStockCount,
    outOfStockCount,
    expiring90DaysCount,
    expiring90DaysValue: expiring90DaysValue.toFixed(2),
    openPoCount,
  };
}
