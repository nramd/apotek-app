import "server-only";
import { DrugClassification } from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { D, roundMoney } from "@/lib/decimal";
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
