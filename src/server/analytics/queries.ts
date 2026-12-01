import "server-only";
import { ContactType, PriceChannel } from "@prisma/client";
import {
  classifyParetoAbc,
  computeDefectaSuggestion,
  computePriceMargin,
  type DefectaStatus,
  type MarginStatus,
  type ParetoClass,
} from "@/lib/analytics-math";
import type { ApotekContext } from "@/lib/apotek-context";
import { D, roundMoney, roundQty } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { resolveSellTierPrice } from "@/lib/selling-pricing";

export type ParetoMetric = "REVENUE" | "QTY";

export type ParetoAnalysisRow = {
  id: string;
  productName: string;
  sku: string | null;
  unitLabel: string;
  qtySoldBase: string;
  revenue: string;
  grossProfit: string;
  numericValue: string;
  sharePercent: string;
  cumulativePercent: string;
  paretoClass: ParetoClass;
};

export type ParetoAnalysisDto = {
  from: string;
  to: string;
  metric: ParetoMetric;
  totalValue: string;
  classSummary: {
    paretoClass: ParetoClass;
    skuCount: number;
    totalValue: string;
    sharePercent: string;
  }[];
  rows: ParetoAnalysisRow[];
};

export async function getParetoAnalysis(
  ctx: ApotekContext,
  params: { from: string; to: string; metric?: ParetoMetric },
): Promise<ParetoAnalysisDto> {
  const metric: ParetoMetric = params.metric === "QTY" ? "QTY" : "REVENUE";
  const start = new Date(`${params.from}T00:00:00.000+07:00`);
  const end = new Date(`${params.to}T23:59:59.999+07:00`);

  const [products, saleItems] = await Promise.all([
    prisma.product.findMany({
      where: { apotekId: ctx.apotek.id, deletedAt: null },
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
    prisma.saleItem.findMany({
      where: {
        saleInvoice: {
          apotekId: ctx.apotek.id,
          isVoided: false,
          userCreatedAt: { gte: start, lte: end },
        },
      },
      select: {
        productId: true,
        baseQty: true,
        subtotal: true,
        cogsTotal: true,
      },
    }),
  ]);

  const aggMap = new Map<
    string,
    {
      qty: ReturnType<typeof D>;
      revenue: ReturnType<typeof D>;
      cogs: ReturnType<typeof D>;
    }
  >();

  for (const it of saleItems) {
    const entry = aggMap.get(it.productId) ?? {
      qty: D(0),
      revenue: D(0),
      cogs: D(0),
    };
    entry.qty = roundQty(entry.qty.add(D(it.baseQty)));
    entry.revenue = roundMoney(entry.revenue.add(D(it.subtotal)));
    entry.cogs = roundMoney(entry.cogs.add(D(it.cogsTotal)));
    aggMap.set(it.productId, entry);
  }

  const rawItems = products.map((p) => {
    const stat = aggMap.get(p.id);
    const qty = stat ? stat.qty : D(0);
    const revenue = stat ? stat.revenue : D(0);
    const grossProfit = stat ? roundMoney(stat.revenue.sub(stat.cogs)) : D(0);
    return {
      id: p.id,
      productName: p.name,
      sku: p.sku,
      unitLabel: p.packagingUnits[0]?.label ?? "Unit",
      qtySoldBase: qty.toFixed(2),
      revenue: revenue.toFixed(2),
      grossProfit: grossProfit.toFixed(2),
      value: metric === "QTY" ? qty : revenue,
    };
  });

  const classified = classifyParetoAbc(rawItems);
  const totalDec = D(classified.total);

  const summaryMap = new Map<
    ParetoClass,
    { skuCount: number; totalValue: ReturnType<typeof D> }
  >([
    ["A", { skuCount: 0, totalValue: D(0) }],
    ["B", { skuCount: 0, totalValue: D(0) }],
    ["C", { skuCount: 0, totalValue: D(0) }],
  ]);

  for (const item of classified.items) {
    const bucket = summaryMap.get(item.paretoClass)!;
    bucket.skuCount += 1;
    bucket.totalValue = roundMoney(bucket.totalValue.add(D(item.numericValue)));
  }

  return {
    from: params.from,
    to: params.to,
    metric,
    totalValue: classified.total,
    classSummary: (["A", "B", "C"] as ParetoClass[]).map((cls) => {
      const b = summaryMap.get(cls)!;
      return {
        paretoClass: cls,
        skuCount: b.skuCount,
        totalValue: b.totalValue.toFixed(2),
        sharePercent: totalDec.gt(0)
          ? roundMoney(b.totalValue.div(totalDec).mul(100)).toFixed(2)
          : "0.00",
      };
    }),
    rows: classified.items.map((r) => ({
      id: r.id,
      productName: r.productName,
      sku: r.sku,
      unitLabel: r.unitLabel,
      qtySoldBase: r.qtySoldBase,
      revenue: r.revenue,
      grossProfit: r.grossProfit,
      numericValue: r.numericValue,
      sharePercent: r.sharePercent,
      cumulativePercent: r.cumulativePercent,
      paretoClass: r.paretoClass,
    })),
  };
}

export type DefectaRowDto = {
  productId: string;
  productName: string;
  sku: string | null;
  drugClassification: string;
  defaultUnitId: string;
  defaultUnitLabel: string;
  currentStockBase: string;
  stockMinimum: number;
  soldQtyPeriod: string;
  avgDailySales: string;
  daysOfSupply: string | null;
  reorderPoint: string;
  suggestedOrderQty: string;
  lastBuyPrice: string;
  lastSupplierId: string | null;
  lastSupplierName: string | null;
  status: DefectaStatus;
};

export type DefectaAnalysisDto = {
  periodDays: number;
  leadTimeDays: number;
  targetCoverageDays: number;
  summary: {
    criticalCount: number;
    lowCount: number;
    safeCount: number;
    suggestedSkuCount: number;
  };
  rows: DefectaRowDto[];
  suppliers: { id: string; name: string }[];
  warehouses: { id: string; name: string; isDefault: boolean }[];
};

export async function getDefectaAnalysis(
  ctx: ApotekContext,
  params?: {
    periodDays?: number;
    leadTimeDays?: number;
    targetCoverageDays?: number;
    onlyNeeded?: boolean;
  },
): Promise<DefectaAnalysisDto> {
  const periodDays = Math.min(180, Math.max(7, params?.periodDays ?? 30));
  const leadTimeDays = Math.min(60, Math.max(0, params?.leadTimeDays ?? 7));
  const targetCoverageDays = Math.min(
    90,
    Math.max(1, params?.targetCoverageDays ?? 14),
  );
  const since = new Date(Date.now() - periodDays * 86_400_000);

  const [products, lotSums, saleItems, buyHistories, suppliers, warehouses] =
    await Promise.all([
      prisma.product.findMany({
        where: { apotekId: ctx.apotek.id, deletedAt: null },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          sku: true,
          drugClassification: true,
          stockMinimum: true,
          priceBuyRef: true,
          packagingUnits: {
            orderBy: [{ isDefault: "desc" }, { label: "asc" }],
            select: { id: true, label: true, isDefault: true },
          },
        },
      }),
      prisma.stockLot.groupBy({
        by: ["productId"],
        where: { apotekId: ctx.apotek.id, qtyRemaining: { gt: 0 } },
        _sum: { qtyRemaining: true },
      }),
      prisma.saleItem.groupBy({
        by: ["productId"],
        where: {
          saleInvoice: {
            apotekId: ctx.apotek.id,
            isVoided: false,
            userCreatedAt: { gte: since },
          },
        },
        _sum: { baseQty: true },
      }),
      prisma.priceBuyHistory.findMany({
        where: { product: { apotekId: ctx.apotek.id } },
        orderBy: { suppliedAt: "desc" },
        include: { supplier: { select: { id: true, name: true } } },
      }),
      prisma.contact.findMany({
        where: {
          apotekId: ctx.apotek.id,
          contactType: ContactType.SUPPLIER,
          deletedAt: null,
        },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      }),
      prisma.warehouse.findMany({
        where: { apotekId: ctx.apotek.id, isActive: true },
        orderBy: [{ isDefault: "desc" }, { name: "asc" }],
        select: { id: true, name: true, isDefault: true },
      }),
    ]);

  const stockMap = new Map(
    lotSums.map((l) => [l.productId, roundQty(D(l._sum.qtyRemaining ?? 0))]),
  );
  const soldMap = new Map(
    saleItems.map((s) => [s.productId, roundQty(D(s._sum.baseQty ?? 0))]),
  );
  const latestBuyMap = new Map<
    string,
    { value: string; supplierId: string; supplierName: string }
  >();
  for (const h of buyHistories) {
    if (!latestBuyMap.has(h.productId)) {
      latestBuyMap.set(h.productId, {
        value: h.value.toFixed(2),
        supplierId: h.supplierId,
        supplierName: h.supplier.name,
      });
    }
  }

  let criticalCount = 0;
  let lowCount = 0;
  let safeCount = 0;
  let suggestedSkuCount = 0;

  const allRows: DefectaRowDto[] = [];
  for (const p of products) {
    const defUnit =
      p.packagingUnits.find((u) => u.isDefault) ?? p.packagingUnits[0];
    if (!defUnit) continue;

    const currentStock = stockMap.get(p.id) ?? D(0);
    const soldQty = soldMap.get(p.id) ?? D(0);
    const suggestion = computeDefectaSuggestion({
      currentStockBase: currentStock,
      stockMinimum: p.stockMinimum,
      soldQtyPeriod: soldQty,
      periodDays,
      leadTimeDays,
      targetCoverageDays,
    });

    if (suggestion.status === "CRITICAL") criticalCount += 1;
    else if (suggestion.status === "LOW") lowCount += 1;
    else safeCount += 1;

    if (D(suggestion.suggestedOrderQty).gt(0)) suggestedSkuCount += 1;

    if (
      params?.onlyNeeded &&
      suggestion.status === "SAFE" &&
      D(suggestion.suggestedOrderQty).lte(0)
    ) {
      continue;
    }

    const latestBuy = latestBuyMap.get(p.id);
    allRows.push({
      productId: p.id,
      productName: p.name,
      sku: p.sku,
      drugClassification: p.drugClassification,
      defaultUnitId: defUnit.id,
      defaultUnitLabel: defUnit.label,
      currentStockBase: currentStock.toFixed(2),
      stockMinimum: p.stockMinimum,
      soldQtyPeriod: soldQty.toFixed(2),
      avgDailySales: suggestion.avgDailySales,
      daysOfSupply: suggestion.daysOfSupply,
      reorderPoint: suggestion.reorderPoint,
      suggestedOrderQty: suggestion.suggestedOrderQty,
      lastBuyPrice: latestBuy?.value ?? p.priceBuyRef.toFixed(2),
      lastSupplierId: latestBuy?.supplierId ?? null,
      lastSupplierName: latestBuy?.supplierName ?? null,
      status: suggestion.status,
    });
  }

  const rank: Record<DefectaStatus, number> = { CRITICAL: 0, LOW: 1, SAFE: 2 };
  allRows.sort((a, b) => {
    if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
    return D(b.suggestedOrderQty).cmp(D(a.suggestedOrderQty));
  });

  return {
    periodDays,
    leadTimeDays,
    targetCoverageDays,
    summary: { criticalCount, lowCount, safeCount, suggestedSkuCount },
    rows: allRows,
    suppliers,
    warehouses,
  };
}

export type PricingAnalysisRowDto = {
  productId: string;
  productName: string;
  sku: string | null;
  defaultUnitId: string;
  defaultUnitLabel: string;
  priceBuyRef: string;
  lastBuyCost: string;
  referenceCost: string;
  currentSellPrice: string;
  marginAmount: string;
  marginPercent: string | null;
  suggestedSellPrice: string;
  status: MarginStatus;
};

export type PricingAnalysisDto = {
  minMarginPercent: number;
  summary: {
    totalProducts: number;
    lossCount: number;
    thinCount: number;
    healthyCount: number;
  };
  rows: PricingAnalysisRowDto[];
};

export async function getPricingAnalysis(
  ctx: ApotekContext,
  minMarginPercent = 15,
): Promise<PricingAnalysisDto> {
  const safeMinMargin = Math.min(90, Math.max(0, minMarginPercent));

  const [products, buyHistories, latestLots] = await Promise.all([
    prisma.product.findMany({
      where: { apotekId: ctx.apotek.id, deletedAt: null },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        sku: true,
        priceSellType: true,
        priceBuyRef: true,
        packagingUnits: {
          orderBy: [{ isDefault: "desc" }, { label: "asc" }],
          select: {
            id: true,
            label: true,
            isDefault: true,
            dividend: true,
            divisor: true,
          },
        },
        priceSellTiers: {
          where: { channel: PriceChannel.OFFLINE },
          select: {
            id: true,
            packagingUnitId: true,
            channel: true,
            value: true,
            minQty: true,
            membershipCode: true,
          },
        },
      },
    }),
    prisma.priceBuyHistory.findMany({
      where: { product: { apotekId: ctx.apotek.id } },
      orderBy: { suppliedAt: "desc" },
      select: { productId: true, value: true },
    }),
    prisma.stockLot.findMany({
      where: { apotekId: ctx.apotek.id },
      orderBy: { suppliedAt: "desc" },
      select: { productId: true, unitCost: true },
    }),
  ]);

  const lastBuyMap = new Map<string, string>();
  for (const h of buyHistories) {
    if (!lastBuyMap.has(h.productId)) {
      lastBuyMap.set(h.productId, h.value.toFixed(2));
    }
  }
  const lotCostMap = new Map<string, string>();
  for (const l of latestLots) {
    if (!lotCostMap.has(l.productId)) {
      lotCostMap.set(l.productId, roundMoney(D(l.unitCost)).toFixed(2));
    }
  }

  let lossCount = 0;
  let thinCount = 0;
  let healthyCount = 0;
  const rows: PricingAnalysisRowDto[] = [];

  for (const p of products) {
    const mappedUnits = p.packagingUnits.map((u) => ({
      id: u.id,
      label: u.label,
      isDefault: u.isDefault,
      dividend: u.dividend.toString(),
      divisor: u.divisor.toString(),
    }));
    const defUnit = mappedUnits.find((u) => u.isDefault) ?? mappedUnits[0];
    if (!defUnit) continue;

    const mappedTiers = p.priceSellTiers.map((t) => ({
      id: t.id,
      packagingUnitId: t.packagingUnitId,
      channel: t.channel,
      value: t.value.toString(),
      minQty: t.minQty,
      membershipCode: t.membershipCode,
    }));

    const resolved = resolveSellTierPrice({
      priceSellType: p.priceSellType,
      unit: defUnit,
      allUnits: mappedUnits,
      tiers: mappedTiers,
      qty: "1",
    });

    const lastBuyCost =
      lastBuyMap.get(p.id) ?? lotCostMap.get(p.id) ?? p.priceBuyRef.toFixed(2);
    const refCost = D(lastBuyCost).gt(D(p.priceBuyRef))
      ? lastBuyCost
      : p.priceBuyRef.toFixed(2);

    const evalRes = computePriceMargin({
      costBase: refCost,
      sellBase: resolved.priceSellPerPackage,
      minMarginPercent: safeMinMargin,
    });

    if (evalRes.status === "LOSS") lossCount += 1;
    else if (evalRes.status === "THIN") thinCount += 1;
    else healthyCount += 1;

    rows.push({
      productId: p.id,
      productName: p.name,
      sku: p.sku,
      defaultUnitId: defUnit.id,
      defaultUnitLabel: defUnit.label,
      priceBuyRef: p.priceBuyRef.toFixed(2),
      lastBuyCost,
      referenceCost: refCost,
      currentSellPrice: resolved.priceSellPerPackage.toFixed(2),
      marginAmount: evalRes.marginAmount,
      marginPercent: evalRes.marginPercent,
      suggestedSellPrice: evalRes.suggestedSellPrice,
      status: evalRes.status,
    });
  }

  const rank: Record<MarginStatus, number> = { LOSS: 0, THIN: 1, HEALTHY: 2 };
  rows.sort((a, b) => rank[a.status] - rank[b.status]);

  return {
    minMarginPercent: safeMinMargin,
    summary: {
      totalProducts: rows.length,
      lossCount,
      thinCount,
      healthyCount,
    },
    rows,
  };
}
