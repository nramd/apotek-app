import "server-only";
import {
  PaymentChannelId,
  PurchaseInvoiceStatus,
  PurchaseOrderStatus,
  StockMutationType,
} from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { D, roundMoney } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { listPayables } from "@/server/finance/payables";

function formatWibDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(d);
}

function enumerateWibDates(from: string, to: string, maxDays = 62): string[] {
  const startMs = new Date(`${from}T00:00:00.000+07:00`).getTime();
  const endMs = new Date(`${to}T00:00:00.000+07:00`).getTime();
  const result: string[] = [];
  for (
    let ms = startMs, count = 0;
    ms <= endMs && count < maxDays;
    ms += 86_400_000, count += 1
  ) {
    result.push(formatWibDate(new Date(ms)));
  }
  return result;
}

const CHANNEL_LABELS: Record<PaymentChannelId, string> = {
  PETTYCASH: "Tunai (Kasir)",
  QRIS: "QRIS",
  BANK_TRANSFER: "Transfer Bank",
  EDC: "Kartu Debit / EDC",
  CREDIT: "Kredit / Tempo",
};

export type SalesDashboardDto = {
  from: string;
  to: string;
  kpis: {
    totalRevenue: string;
    totalTransactions: number;
    avgOrderValue: string;
    totalCogs: string;
    grossProfit: string;
    marginPercent: string;
    totalDiscountAndVoucher: string;
  };
  dailyTrend: {
    date: string;
    label: string;
    revenue: string;
    transactions: number;
  }[];
  paymentBreakdown: {
    channelId: PaymentChannelId;
    label: string;
    amount: string;
    sharePercent: string;
  }[];
  topProducts: {
    productId: string;
    productName: string;
    sku: string | null;
    qtyBase: string;
    unitLabel: string;
    revenue: string;
    grossProfit: string;
  }[];
  topCustomers: {
    customerId: string | null;
    customerName: string;
    transactions: number;
    totalSpent: string;
  }[];
};

export async function getSalesDashboard(
  ctx: ApotekContext,
  from: string,
  to: string,
): Promise<SalesDashboardDto> {
  const start = new Date(`${from}T00:00:00.000+07:00`);
  const end = new Date(`${to}T23:59:59.999+07:00`);

  const sales = await prisma.saleInvoice.findMany({
    where: {
      apotekId: ctx.apotek.id,
      isVoided: false,
      userCreatedAt: { gte: start, lte: end },
    },
    include: {
      customer: { select: { id: true, name: true } },
      items: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
              sku: true,
              packagingUnits: {
                where: { isDefault: true },
                select: { label: true },
              },
            },
          },
        },
      },
      payments: true,
    },
  });

  let totalRevenue = D(0);
  let totalCogs = D(0);
  let totalDiscountAndVoucher = D(0);

  const dayMap = new Map<string, { revenue: ReturnType<typeof D>; count: number }>();
  const channelMap = new Map<PaymentChannelId, ReturnType<typeof D>>();
  const productAgg = new Map<
    string,
    {
      productId: string;
      productName: string;
      sku: string | null;
      unitLabel: string;
      qtyBase: ReturnType<typeof D>;
      revenue: ReturnType<typeof D>;
      cogs: ReturnType<typeof D>;
    }
  >();
  const customerAgg = new Map<
    string,
    {
      customerId: string | null;
      customerName: string;
      transactions: number;
      totalSpent: ReturnType<typeof D>;
    }
  >();

  for (const s of sales) {
    const rev = D(s.grandTotal);
    const invCogs = s.items.reduce((acc, it) => acc.add(D(it.cogsTotal)), D(0));
    const itemDisc = s.items.reduce(
      (acc, it) => acc.add(D(it.subtotalDiscount)),
      D(0),
    );
    const invDisc = D(s.priceDiscount)
      .add(D(s.voucherDiscount))
      .add(itemDisc);

    totalRevenue = roundMoney(totalRevenue.add(rev));
    totalCogs = roundMoney(totalCogs.add(invCogs));
    totalDiscountAndVoucher = roundMoney(totalDiscountAndVoucher.add(invDisc));

    const dayKey = formatWibDate(s.userCreatedAt);
    const dayEntry = dayMap.get(dayKey) ?? { revenue: D(0), count: 0 };
    dayEntry.revenue = roundMoney(dayEntry.revenue.add(rev));
    dayEntry.count += 1;
    dayMap.set(dayKey, dayEntry);

    // Hitung pembayaran neto (kurangi kembalian pada tunai bila ada)
    let changeLeft = D(s.changeAmount);
    for (const p of s.payments) {
      let amt = D(p.amount);
      if (p.channelId === PaymentChannelId.PETTYCASH && changeLeft.gt(0)) {
        const deduct = amt.lt(changeLeft) ? amt : changeLeft;
        amt = amt.sub(deduct);
        changeLeft = changeLeft.sub(deduct);
      }
      if (amt.gt(0)) {
        channelMap.set(
          p.channelId,
          roundMoney((channelMap.get(p.channelId) ?? D(0)).add(amt)),
        );
      }
    }

    for (const it of s.items) {
      const existing = productAgg.get(it.productId) ?? {
        productId: it.productId,
        productName: it.product.name,
        sku: it.product.sku,
        unitLabel: it.product.packagingUnits[0]?.label ?? "Unit",
        qtyBase: D(0),
        revenue: D(0),
        cogs: D(0),
      };
      existing.qtyBase = existing.qtyBase.add(D(it.baseQty));
      existing.revenue = roundMoney(existing.revenue.add(D(it.subtotal)));
      existing.cogs = roundMoney(existing.cogs.add(D(it.cogsTotal)));
      productAgg.set(it.productId, existing);
    }

    const cKey = s.customerId ?? "WALKIN";
    const cEntry = customerAgg.get(cKey) ?? {
      customerId: s.customerId,
      customerName: s.customer?.name ?? "Pelanggan Umum (Walk-in)",
      transactions: 0,
      totalSpent: D(0),
    };
    cEntry.transactions += 1;
    cEntry.totalSpent = roundMoney(cEntry.totalSpent.add(rev));
    customerAgg.set(cKey, cEntry);
  }

  const grossProfit = roundMoney(totalRevenue.sub(totalCogs));
  const marginPercent = totalRevenue.gt(0)
    ? roundMoney(grossProfit.div(totalRevenue).mul(100)).toFixed(2)
    : "0.00";
  const avgOrderValue =
    sales.length > 0 ? roundMoney(totalRevenue.div(sales.length)) : D(0);

  const dailyTrend = enumerateWibDates(from, to).map((dateStr) => {
    const d = dayMap.get(dateStr);
    return {
      date: dateStr,
      label: `${dateStr.slice(8, 10)}/${dateStr.slice(5, 7)}`,
      revenue: d ? d.revenue.toFixed(2) : "0.00",
      transactions: d?.count ?? 0,
    };
  });

  const paymentTotal = Array.from(channelMap.values()).reduce(
    (acc, v) => acc.add(v),
    D(0),
  );
  const paymentBreakdown = Array.from(channelMap.entries())
    .map(([channelId, amount]) => ({
      channelId,
      label: CHANNEL_LABELS[channelId],
      amount: amount.toFixed(2),
      sharePercent: paymentTotal.gt(0)
        ? roundMoney(amount.div(paymentTotal).mul(100)).toFixed(2)
        : "0.00",
    }))
    .sort((a, b) => D(b.amount).cmp(D(a.amount)));

  const topProducts = Array.from(productAgg.values())
    .sort((a, b) => b.revenue.cmp(a.revenue))
    .slice(0, 10)
    .map((p) => ({
      productId: p.productId,
      productName: p.productName,
      sku: p.sku,
      qtyBase: p.qtyBase.toFixed(2),
      unitLabel: p.unitLabel,
      revenue: p.revenue.toFixed(2),
      grossProfit: roundMoney(p.revenue.sub(p.cogs)).toFixed(2),
    }));

  const topCustomers = Array.from(customerAgg.values())
    .sort((a, b) => b.totalSpent.cmp(a.totalSpent))
    .slice(0, 10)
    .map((c) => ({
      customerId: c.customerId,
      customerName: c.customerName,
      transactions: c.transactions,
      totalSpent: c.totalSpent.toFixed(2),
    }));

  return {
    from,
    to,
    kpis: {
      totalRevenue: totalRevenue.toFixed(2),
      totalTransactions: sales.length,
      avgOrderValue: avgOrderValue.toFixed(2),
      totalCogs: roundMoney(totalCogs).toFixed(2),
      grossProfit: grossProfit.toFixed(2),
      marginPercent,
      totalDiscountAndVoucher: totalDiscountAndVoucher.toFixed(2),
    },
    dailyTrend,
    paymentBreakdown,
    topProducts,
    topCustomers,
  };
}

export type PurchasingDashboardDto = {
  from: string;
  to: string;
  kpis: {
    totalPurchasing: string;
    invoiceCount: number;
    totalOutstandingPayable: string;
    totalOverduePayable: string;
    dueWithin7DaysCount: number;
    activePoCount: number;
  };
  duePayables: {
    id: string;
    invoiceCode: string;
    supplierName: string;
    dueDate: string;
    daysUntilDue: number;
    remainingAmount: string;
    status: string;
  }[];
  activeOrders: {
    id: string;
    poCode: string;
    poType: string;
    status: PurchaseOrderStatus;
    supplierName: string;
    orderDate: string;
    expectedDate: string | null;
    estimatedTotal: string;
  }[];
  topSuppliers: {
    supplierId: string;
    supplierName: string;
    invoiceCount: number;
    totalSpend: string;
  }[];
};

export async function getPurchasingDashboard(
  ctx: ApotekContext,
  from: string,
  to: string,
): Promise<PurchasingDashboardDto> {
  const start = new Date(`${from}T00:00:00.000+07:00`);
  const end = new Date(`${to}T23:59:59.999+07:00`);
  const todayStr = formatWibDate(new Date());
  const todayMs = new Date(`${todayStr}T00:00:00.000+07:00`).getTime();

  const [invoices, payablesData, activeOrders] = await Promise.all([
    prisma.purchaseInvoice.findMany({
      where: {
        apotekId: ctx.apotek.id,
        status: PurchaseInvoiceStatus.POSTED,
        isVoided: false,
        invoiceDate: { gte: start, lte: end },
      },
      include: { supplier: { select: { id: true, name: true } } },
    }),
    listPayables(ctx),
    prisma.purchaseOrder.findMany({
      where: {
        apotekId: ctx.apotek.id,
        status: {
          in: [
            PurchaseOrderStatus.DRAFT,
            PurchaseOrderStatus.SENT,
            PurchaseOrderStatus.PARTIAL_RECEIVED,
          ],
        },
      },
      orderBy: [{ orderDate: "desc" }],
      take: 15,
      include: { supplier: { select: { name: true } } },
    }),
  ]);

  let totalPurchasing = D(0);
  const supAgg = new Map<
    string,
    {
      supplierId: string;
      supplierName: string;
      invoiceCount: number;
      totalSpend: ReturnType<typeof D>;
    }
  >();

  for (const inv of invoices) {
    const gt = D(inv.grandTotal);
    totalPurchasing = roundMoney(totalPurchasing.add(gt));
    const entry = supAgg.get(inv.supplierId) ?? {
      supplierId: inv.supplierId,
      supplierName: inv.supplier.name,
      invoiceCount: 0,
      totalSpend: D(0),
    };
    entry.invoiceCount += 1;
    entry.totalSpend = roundMoney(entry.totalSpend.add(gt));
    supAgg.set(inv.supplierId, entry);
  }

  const unpaidPayables = payablesData.invoices
    .filter((p) => p.status !== "PAID")
    .map((p) => {
      const dueMs = new Date(`${p.paymentDueDate}T00:00:00.000+07:00`).getTime();
      const daysUntilDue = Math.round((dueMs - todayMs) / 86_400_000);
      return {
        id: p.id,
        invoiceCode: p.invoiceCode,
        supplierName: p.supplierName,
        dueDate: p.paymentDueDate,
        daysUntilDue,
        remainingAmount: p.remainingAmount,
        status: p.status,
      };
    })
    .sort((a, b) => a.daysUntilDue - b.daysUntilDue);

  const dueWithin7DaysCount = unpaidPayables.filter(
    (p) => p.daysUntilDue <= 7,
  ).length;

  return {
    from,
    to,
    kpis: {
      totalPurchasing: totalPurchasing.toFixed(2),
      invoiceCount: invoices.length,
      totalOutstandingPayable: payablesData.summary.totalPayable,
      totalOverduePayable: payablesData.summary.totalOverdue,
      dueWithin7DaysCount,
      activePoCount: activeOrders.length,
    },
    duePayables: unpaidPayables.slice(0, 15),
    activeOrders: activeOrders.map((po) => ({
      id: po.id,
      poCode: po.poCode,
      poType: po.poType,
      status: po.status,
      supplierName: po.supplier.name,
      orderDate: formatWibDate(po.orderDate),
      expectedDate: po.expectedDate ? formatWibDate(po.expectedDate) : null,
      estimatedTotal: po.estimatedTotal.toFixed(2),
    })),
    topSuppliers: Array.from(supAgg.values())
      .sort((a, b) => b.totalSpend.cmp(a.totalSpend))
      .slice(0, 10)
      .map((s) => ({
        supplierId: s.supplierId,
        supplierName: s.supplierName,
        invoiceCount: s.invoiceCount,
        totalSpend: s.totalSpend.toFixed(2),
      })),
  };
}

export type InventoryDashboardDto = {
  days: number;
  kpis: {
    currentStockValue: string;
    activeSkuCount: number;
    lowStockSkuCount: number;
    expiring90DaysValue: string;
    expiring90DaysLotCount: number;
    disposalLoss30Days: string;
  };
  dailyValueTrend: {
    date: string;
    label: string;
    stockValue: string;
    valueDelta: string;
  }[];
  warehouseValues: {
    warehouseId: string;
    warehouseName: string;
    lotCount: number;
    stockValue: string;
  }[];
  topValueProducts: {
    productId: string;
    productName: string;
    sku: string | null;
    qtyBase: string;
    unitLabel: string;
    stockValue: string;
  }[];
};

export async function getInventoryDashboard(
  ctx: ApotekContext,
  days = 14,
): Promise<InventoryDashboardDto> {
  const safeDays = Math.min(31, Math.max(7, days));
  const now = new Date();
  const todayStr = formatWibDate(now);
  const startWindow = new Date(
    new Date(`${todayStr}T00:00:00.000+07:00`).getTime() -
      (safeDays - 1) * 86_400_000,
  );
  const limit90 = new Date(now.getTime() + 90 * 86_400_000);
  const limit30Past = new Date(now.getTime() - 30 * 86_400_000);

  const [products, lots, mutationsWindow, disposals30] = await Promise.all([
    prisma.product.findMany({
      where: { apotekId: ctx.apotek.id, deletedAt: null },
      select: {
        id: true,
        name: true,
        sku: true,
        stockMinimum: true,
        packagingUnits: {
          where: { isDefault: true },
          select: { label: true },
        },
      },
    }),
    prisma.stockLot.findMany({
      where: { apotekId: ctx.apotek.id, qtyRemaining: { gt: 0 } },
      include: { warehouse: { select: { id: true, name: true } } },
    }),
    prisma.stockMutation.findMany({
      where: {
        apotekId: ctx.apotek.id,
        createdAt: { gte: startWindow },
      },
      select: {
        qtyDelta: true,
        unitCost: true,
        createdAt: true,
      },
    }),
    prisma.stockMutation.findMany({
      where: {
        apotekId: ctx.apotek.id,
        mutationType: StockMutationType.EXPIRED_DISPOSAL,
        createdAt: { gte: limit30Past },
      },
      select: { qtyDelta: true, unitCost: true },
    }),
  ]);

  let currentStockValue = D(0);
  let expiring90DaysValue = D(0);
  let expiring90DaysLotCount = 0;

  const qtyPerProduct = new Map<string, ReturnType<typeof D>>();
  const valPerProduct = new Map<string, ReturnType<typeof D>>();
  const whAgg = new Map<
    string,
    {
      warehouseId: string;
      warehouseName: string;
      lotCount: number;
      stockValue: ReturnType<typeof D>;
    }
  >();

  for (const lot of lots) {
    const qty = D(lot.qtyRemaining);
    const val = roundMoney(qty.mul(D(lot.unitCost)));
    currentStockValue = roundMoney(currentStockValue.add(val));

    if (lot.expireDate <= limit90) {
      expiring90DaysValue = roundMoney(expiring90DaysValue.add(val));
      expiring90DaysLotCount += 1;
    }

    qtyPerProduct.set(
      lot.productId,
      (qtyPerProduct.get(lot.productId) ?? D(0)).add(qty),
    );
    valPerProduct.set(
      lot.productId,
      roundMoney((valPerProduct.get(lot.productId) ?? D(0)).add(val)),
    );

    const wEntry = whAgg.get(lot.warehouseId) ?? {
      warehouseId: lot.warehouseId,
      warehouseName: lot.warehouse.name,
      lotCount: 0,
      stockValue: D(0),
    };
    wEntry.lotCount += 1;
    wEntry.stockValue = roundMoney(wEntry.stockValue.add(val));
    whAgg.set(lot.warehouseId, wEntry);
  }

  let lowStockSkuCount = 0;
  const prodList = products.map((p) => {
    const qty = qtyPerProduct.get(p.id) ?? D(0);
    if (qty.lte(p.stockMinimum)) {
      lowStockSkuCount += 1;
    }
    return {
      productId: p.id,
      productName: p.name,
      sku: p.sku,
      qtyBase: qty.toFixed(2),
      unitLabel: p.packagingUnits[0]?.label ?? "Unit",
      stockValueDec: valPerProduct.get(p.id) ?? D(0),
    };
  });

  const disposalLoss30Days = disposals30.reduce(
    (acc, m) => roundMoney(acc.add(D(m.qtyDelta).abs().mul(D(m.unitCost)))),
    D(0),
  );

  // Rekonstruksi nilai stok akhir hari mundur dari nilai aset saat ini
  const deltaPerDay = new Map<string, ReturnType<typeof D>>();
  for (const m of mutationsWindow) {
    const dayKey = formatWibDate(m.createdAt);
    const valDelta = roundMoney(D(m.qtyDelta).mul(D(m.unitCost)));
    deltaPerDay.set(
      dayKey,
      roundMoney((deltaPerDay.get(dayKey) ?? D(0)).add(valDelta)),
    );
  }

  const dates = enumerateWibDates(formatWibDate(startWindow), todayStr, safeDays);
  const reverseTrend: {
    date: string;
    label: string;
    stockValue: string;
    valueDelta: string;
  }[] = [];

  let cursorValue = currentStockValue;
  for (let i = dates.length - 1; i >= 0; i--) {
    const dateStr = dates[i];
    const dayDelta = deltaPerDay.get(dateStr) ?? D(0);
    const clampedEndVal = cursorValue.lt(0) ? D(0) : cursorValue;
    reverseTrend.push({
      date: dateStr,
      label: `${dateStr.slice(8, 10)}/${dateStr.slice(5, 7)}`,
      stockValue: clampedEndVal.toFixed(2),
      valueDelta: dayDelta.toFixed(2),
    });
    cursorValue = roundMoney(cursorValue.sub(dayDelta));
  }
  reverseTrend.reverse();

  return {
    days: safeDays,
    kpis: {
      currentStockValue: currentStockValue.toFixed(2),
      activeSkuCount: products.length,
      lowStockSkuCount,
      expiring90DaysValue: expiring90DaysValue.toFixed(2),
      expiring90DaysLotCount,
      disposalLoss30Days: disposalLoss30Days.toFixed(2),
    },
    dailyValueTrend: reverseTrend,
    warehouseValues: Array.from(whAgg.values())
      .sort((a, b) => b.stockValue.cmp(a.stockValue))
      .map((w) => ({
        warehouseId: w.warehouseId,
        warehouseName: w.warehouseName,
        lotCount: w.lotCount,
        stockValue: w.stockValue.toFixed(2),
      })),
    topValueProducts: prodList
      .sort((a, b) => b.stockValueDec.cmp(a.stockValueDec))
      .slice(0, 10)
      .map((p) => ({
        productId: p.productId,
        productName: p.productName,
        sku: p.sku,
        qtyBase: p.qtyBase,
        unitLabel: p.unitLabel,
        stockValue: p.stockValueDec.toFixed(2),
      })),
  };
}
