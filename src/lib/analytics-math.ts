import { Prisma } from "@prisma/client";
import { D, roundMoney, roundQty } from "@/lib/decimal";

export type ParetoClass = "A" | "B" | "C";

export type ParetoItemResult<T> = T & {
  numericValue: string;
  sharePercent: string;
  cumulativePercent: string;
  paretoClass: ParetoClass;
};

/**
 * Klasifikasi Pareto A-B-C:
 * - Kelas A: Kontribusi kumulatif <= 80% (item teratas bernilai > 0 selalu masuk A)
 * - Kelas B: Kontribusi kumulatif > 80% s/d <= 95%
 * - Kelas C: Kontribusi kumulatif > 95% atau nilai <= 0
 */
export function classifyParetoAbc<
  T extends { id: string; value: Prisma.Decimal.Value },
>(
  items: T[],
): { total: string; items: ParetoItemResult<T>[] } {
  const sorted = [...items].sort((a, b) => D(b.value).cmp(D(a.value)));
  const total = sorted.reduce((acc, it) => {
    const v = D(it.value);
    return v.gt(0) ? acc.add(v) : acc;
  }, D(0));

  let running = D(0);
  const mapped: ParetoItemResult<T>[] = sorted.map((it, idx) => {
    const v = D(it.value);
    if (total.lte(0) || v.lte(0)) {
      return {
        ...it,
        numericValue: roundMoney(v.lt(0) ? D(0) : v).toFixed(2),
        sharePercent: "0.00",
        cumulativePercent: total.gt(0)
          ? Prisma.Decimal.min(
              D(100),
              roundMoney(running.div(total).mul(100)),
            ).toFixed(2)
          : "0.00",
        paretoClass: "C",
      };
    }

    running = running.add(v);
    const sharePct = roundMoney(v.div(total).mul(100));
    const cumPct = Prisma.Decimal.min(
      D(100),
      roundMoney(running.div(total).mul(100)),
    );

    let paretoClass: ParetoClass = "C";
    if (idx === 0 || cumPct.lte(80)) {
      paretoClass = "A";
    } else if (cumPct.lte(95)) {
      paretoClass = "B";
    }

    return {
      ...it,
      numericValue: roundMoney(v).toFixed(2),
      sharePercent: sharePct.toFixed(2),
      cumulativePercent: cumPct.toFixed(2),
      paretoClass,
    };
  });

  return {
    total: roundMoney(total).toFixed(2),
    items: mapped,
  };
}

export type DefectaStatus = "CRITICAL" | "LOW" | "SAFE";

export type DefectaSuggestionResult = {
  avgDailySales: string;
  daysOfSupply: string | null;
  reorderPoint: string;
  suggestedOrderQty: string;
  status: DefectaStatus;
};

/**
 * Menghitung saran order ulang (Defecta) berdasarkan stok aktif, stok minimum,
 * kecepatan jual harian (avgDailySales), lead time supplier, dan target cakupan hari.
 */
export function computeDefectaSuggestion(params: {
  currentStockBase: Prisma.Decimal.Value;
  stockMinimum: Prisma.Decimal.Value;
  soldQtyPeriod: Prisma.Decimal.Value;
  periodDays: number;
  leadTimeDays: number;
  targetCoverageDays: number;
}): DefectaSuggestionResult {
  const current = D(params.currentStockBase);
  const minStock = D(params.stockMinimum);
  const sold = D(params.soldQtyPeriod);
  const periodDays = Math.max(1, params.periodDays);
  const leadTimeDays = Math.max(0, params.leadTimeDays);
  const targetCoverageDays = Math.max(1, params.targetCoverageDays);

  const avgDaily = sold.gt(0) ? sold.div(periodDays) : D(0);
  const daysOfSupply = avgDaily.gt(0)
    ? current.div(avgDaily).toDecimalPlaces(1, Prisma.Decimal.ROUND_HALF_UP).toFixed(1)
    : null;

  const reorderPoint = roundQty(avgDaily.mul(leadTimeDays).add(minStock));
  const targetStock = Prisma.Decimal.max(
    minStock,
    avgDaily.mul(leadTimeDays + targetCoverageDays),
  );
  const rawNeed = targetStock.sub(current);
  const suggestedOrderQty = rawNeed.gt(0)
    ? rawNeed.toDecimalPlaces(0, Prisma.Decimal.ROUND_CEIL).toFixed(0)
    : "0";

  let status: DefectaStatus = "SAFE";
  if (
    current.lte(0) ||
    (daysOfSupply !== null && D(daysOfSupply).lte(leadTimeDays)) ||
    (minStock.gt(0) && current.lte(minStock.div(2)))
  ) {
    status = "CRITICAL";
  } else if (
    current.lte(reorderPoint) ||
    (minStock.gt(0) && current.lte(minStock)) ||
    D(suggestedOrderQty).gt(0)
  ) {
    status = "LOW";
  }

  return {
    avgDailySales: roundQty(avgDaily).toFixed(4),
    daysOfSupply,
    reorderPoint: reorderPoint.toFixed(2),
    suggestedOrderQty,
    status,
  };
}

export type MarginStatus = "LOSS" | "THIN" | "HEALTHY";

export type PriceMarginResult = {
  marginAmount: string;
  marginPercent: string | null;
  suggestedSellPrice: string;
  status: MarginStatus;
};

/**
 * Evaluasi margin harga jual vs HPP/beli terakhir terhadap target margin minimal (%).
 */
export function computePriceMargin(params: {
  costBase: Prisma.Decimal.Value;
  sellBase: Prisma.Decimal.Value;
  minMarginPercent: number | string;
}): PriceMarginResult {
  const cost = roundMoney(D(params.costBase));
  const sell = roundMoney(D(params.sellBase));
  const minPct = D(params.minMarginPercent);

  const marginAmount = roundMoney(sell.sub(cost));
  const marginPercent = sell.gt(0)
    ? roundMoney(marginAmount.div(sell).mul(100)).toFixed(2)
    : null;

  const suggestedSellPrice =
    cost.gt(0) && minPct.lt(100)
      ? roundMoney(cost.div(D(1).sub(minPct.div(100)))).toFixed(2)
      : cost.toFixed(2);

  let status: MarginStatus = "HEALTHY";
  if (sell.lte(0) || marginAmount.lt(0)) {
    status = "LOSS";
  } else if (marginPercent !== null && D(marginPercent).lt(minPct)) {
    status = "THIN";
  }

  return {
    marginAmount: marginAmount.toFixed(2),
    marginPercent,
    suggestedSellPrice,
    status,
  };
}
