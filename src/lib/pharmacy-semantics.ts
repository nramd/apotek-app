import { DrugClassification, Prisma } from "@prisma/client";
import { D, pricePerPackage, roundMoney, type UnitRatio } from "@/lib/decimal";

export type SemanticTone =
  | "slate"
  | "emerald"
  | "sky"
  | "amber"
  | "rose"
  | "purple"
  | "crimson";

export type ExpiryUrgencyLevel = "EXPIRED" | "CRITICAL" | "WARNING" | "SAFE" | "NONE";

export type ExpiryUrgencyInfo = {
  level: ExpiryUrgencyLevel;
  daysLeft: number | null;
  label: string;
  tone: SemanticTone;
};

export type StockUrgencyLevel = "OUT" | "LOW" | "OK";

export type StockUrgencyInfo = {
  level: StockUrgencyLevel;
  label: string;
  tone: SemanticTone;
};

export type DrugClassSemantic = {
  label: string;
  shortLabel: string;
  tone: SemanticTone;
  isControlled: boolean;
};

export const DRUG_CLASS_SEMANTICS: Record<DrugClassification, DrugClassSemantic> = {
  BIASA: {
    label: "Obat Bebas",
    shortLabel: "Bebas",
    tone: "emerald",
    isControlled: false,
  },
  BEBAS_TERBATAS: {
    label: "Bebas Terbatas",
    shortLabel: "B. Terbatas",
    tone: "sky",
    isControlled: false,
  },
  KERAS: {
    label: "Obat Keras",
    shortLabel: "Keras",
    tone: "rose",
    isControlled: false,
  },
  PSIKOTROPIKA: {
    label: "Psikotropika",
    shortLabel: "Psikotropika",
    tone: "purple",
    isControlled: true,
  },
  NARKOTIKA: {
    label: "Narkotika",
    shortLabel: "Narkotika",
    tone: "crimson",
    isControlled: true,
  },
  ALKES: {
    label: "Alkes",
    shortLabel: "Alkes",
    tone: "slate",
    isControlled: false,
  },
  LAINNYA: {
    label: "Lainnya",
    shortLabel: "Lainnya",
    tone: "slate",
    isControlled: false,
  },
};

export function getJakartaTodayIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(now);
}

function formatShortIndonesianDate(isoDate: string): string {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  }).format(dt);
}

export function getExpiryUrgency(
  expireDate: string | null,
  todayIso: string = getJakartaTodayIso(),
): ExpiryUrgencyInfo {
  if (!expireDate) {
    return {
      level: "NONE",
      daysLeft: null,
      label: "Tanpa ED",
      tone: "slate",
    };
  }

  const targetMs = Date.parse(`${expireDate}T00:00:00Z`);
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  if (Number.isNaN(targetMs) || Number.isNaN(todayMs)) {
    return {
      level: "SAFE",
      daysLeft: null,
      label: `ED ${expireDate}`,
      tone: "slate",
    };
  }

  const daysLeft = Math.round((targetMs - todayMs) / 86_400_000);
  if (daysLeft <= 0) {
    return {
      level: "EXPIRED",
      daysLeft,
      label: daysLeft === 0 ? "Kedaluwarsa Hari Ini" : `Kedaluwarsa (${Math.abs(daysLeft)}h lalu)`,
      tone: "rose",
    };
  }
  if (daysLeft <= 30) {
    return {
      level: "CRITICAL",
      daysLeft,
      label: `ED ${daysLeft}h lagi`,
      tone: "rose",
    };
  }
  if (daysLeft <= 90) {
    return {
      level: "WARNING",
      daysLeft,
      label: `ED ${daysLeft}h lagi`,
      tone: "amber",
    };
  }
  return {
    level: "SAFE",
    daysLeft,
    label: `ED ${formatShortIndonesianDate(expireDate)}`,
    tone: "slate",
  };
}

export function getStockUrgency(
  stockBase: string | number,
  minStock = 0,
): StockUrgencyInfo {
  const qty = typeof stockBase === "number" ? stockBase : Number(stockBase);
  if (!Number.isFinite(qty) || qty <= 0) {
    return { level: "OUT", label: "Habis", tone: "rose" };
  }
  if (minStock > 0 && qty <= minStock) {
    return { level: "LOW", label: "Menipis", tone: "amber" };
  }
  return { level: "OK", label: "Tersedia", tone: "emerald" };
}

export function formatPhysicianName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "";
  const withoutDuplicate = trimmed.replace(/^(dr\.?\s*)+/i, "dr. ");
  return withoutDuplicate.startsWith("dr. ")
    ? withoutDuplicate
    : `dr. ${withoutDuplicate}`;
}

export type MutationTypeMeta = {
  label: string;
  tone: SemanticTone;
};

const MUTATION_META_MAP: Record<string, MutationTypeMeta> = {
  PURCHASE_IN: { label: "Masuk Faktur PBF", tone: "emerald" },
  SALE_OUT: { label: "Keluar Penjualan", tone: "sky" },
  PRESCRIPTION_OUT: { label: "Keluar Resep", tone: "purple" },
  SALE_RETURN_IN: { label: "Retur Jual", tone: "emerald" },
  PURCHASE_RETURN_OUT: { label: "Retur ke PBF", tone: "amber" },
  OPNAME_ADJUSTMENT: { label: "Penyesuaian Opname", tone: "amber" },
  MANUAL_ADJUSTMENT: { label: "Koreksi Manual", tone: "slate" },
  TRANSFER_OUT: { label: "Mutasi Keluar", tone: "sky" },
  TRANSFER_IN: { label: "Mutasi Masuk", tone: "emerald" },
  EXPIRED_DISPOSAL: { label: "Pemusnahan ED", tone: "rose" },
  EXPIRED_DISPOSAL_OUT: { label: "Pemusnahan ED", tone: "rose" },
  SALE_VOID_IN: { label: "Batal / Void Jual", tone: "amber" },
  PURCHASE_VOID_OUT: { label: "Batal / Void Beli", tone: "rose" },
};

export function getMutationTypeMeta(mutationType: string): MutationTypeMeta {
  return (
    MUTATION_META_MAP[mutationType] ?? {
      label: mutationType,
      tone: "slate",
    }
  );
}

/**
 * Menghitung persentase margin kotor terhadap HNA dasar menggunakan Decimal eksak.
 */
export function computeMarginPercent(
  hna: string,
  sellPrice: string | null | undefined,
): string | null {
  if (!sellPrice) return null;
  try {
    const hnaDec = D(hna);
    const sellDec = D(sellPrice);
    if (hnaDec.lte(0) || sellDec.lte(0)) return null;
    return sellDec.sub(hnaDec).div(hnaDec).mul(100).toFixed(1);
  } catch {
    return null;
  }
}

function trimDecimalZeros(val: string): string {
  return val.replace(/(\.\d*?[1-9])0+$/, "$1").replace(/\.0+$/, "");
}

/**
 * Mengubah label satuan kemasan (mis. "Strip", "Box Besar") menjadi kode kanonik "key_...".
 */
export function toUnitCodeSlug(label: string): string {
  const slug = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `key_${slug || "unit"}`;
}

/**
 * Menghitung HPP per satuan jual dasar dari HPP satuan beli distributor dan angka konversi:
 * baseHpp = roundMoney(buyPrice / conversionQty)
 */
export function computeBaseHppFromBuyPrice(
  buyPrice: string,
  conversionQty: string,
): string {
  try {
    const buyDec = D(buyPrice || "0");
    const convDec = D(conversionQty || "0");
    if (buyDec.lte(0) || convDec.lte(0)) return "0.00";
    return roundMoney(buyDec.div(convDec)).toFixed(2);
  } catch {
    return "0.00";
  }
}

/**
 * Memformat rasio dividend/divisor menjadi angka polos ringkas (mis. "12", "10.5", "0.0833").
 */
export function formatUnitRatioPlain(
  dividend: Prisma.Decimal.Value,
  divisor: Prisma.Decimal.Value,
): string {
  try {
    const divDec = D(divisor || "1");
    if (divDec.lte(0)) return "1";
    const ratio = D(dividend || "1").div(divDec).toDecimalPlaces(4);
    return trimDecimalZeros(ratio.toFixed(4));
  } catch {
    return "1";
  }
}

const BUY_UNIT_PRIORITY = [
  "box",
  "dus",
  "karton",
  "kaleng",
  "botol",
  "tube",
  "strip",
  "pcs",
];

const SELL_UNIT_PRIORITY = [
  "strip",
  "tablet",
  "kapsul",
  "botol",
  "tube",
  "sachet",
  "pcs",
  "ampul",
  "vial",
  "box",
];

/**
 * Mengurutkan daftar satuan agar kemasan besar tampil teratas untuk Satuan Beli
 * dan satuan eceran tampil teratas untuk Satuan Jual Terkecil.
 */
export function sortUnitOptions(
  labels: string[],
  kind: "buy" | "sell",
): string[] {
  const dedup = new Map<string, string>();
  for (const raw of labels) {
    const clean = raw.trim();
    if (clean && !dedup.has(clean.toLowerCase())) {
      dedup.set(clean.toLowerCase(), clean);
    }
  }

  const priorityList = kind === "buy" ? BUY_UNIT_PRIORITY : SELL_UNIT_PRIORITY;
  const priorityMap = new Map(priorityList.map((name, idx) => [name, idx]));

  return Array.from(dedup.values()).sort((a, b) => {
    const pa = priorityMap.get(a.toLowerCase()) ?? Number.MAX_SAFE_INTEGER;
    const pb = priorityMap.get(b.toLowerCase()) ?? Number.MAX_SAFE_INTEGER;
    if (pa !== pb) return pa - pb;
    return a.localeCompare(b);
  });
}

/**
 * Menghitung HPP per kemasan dari HPP satuan dasar dan rasio konversi unit.
 */
export function computePackageHpp(
  baseHpp: string,
  unit: UnitRatio | undefined,
): string {
  if (!unit) return "0.00";
  try {
    const hppDec = D(baseHpp || "0");
    if (hppDec.lte(0) || D(unit.dividend).lte(0) || D(unit.divisor).lte(0)) {
      return "0.00";
    }
    return roundMoney(pricePerPackage(hppDec, unit)).toFixed(2);
  } catch {
    return "0.00";
  }
}

/**
 * Menghitung persentase margin markup terhadap HPP kemasan: ((HargaJual - HPP) / HPP) * 100.
 */
export function computeMarkupPercentExact(
  packageHpp: string,
  packageSellPrice: string | null | undefined,
  dp = 2,
): string | null {
  if (!packageSellPrice) return null;
  try {
    const hppDec = D(packageHpp || "0");
    const sellDec = D(packageSellPrice || "0");
    if (hppDec.lte(0) || sellDec.lte(0)) return null;
    const pct = sellDec
      .sub(hppDec)
      .div(hppDec)
      .mul(100)
      .toDecimalPlaces(dp, Prisma.Decimal.ROUND_HALF_UP);
    return trimDecimalZeros(pct.toFixed(dp));
  } catch {
    return null;
  }
}

/**
 * Menghitung Harga Jual Kemasan dari HPP kemasan dan persentase markup: HPP * (1 + Margin / 100).
 */
export function computeSellPriceFromMarkup(
  packageHpp: string,
  markupPercent: string,
): string | null {
  try {
    const hppDec = D(packageHpp || "0");
    const pctDec = D(markupPercent);
    if (hppDec.lte(0)) return null;
    const multiplier = D(1).add(pctDec.div(100));
    if (multiplier.lte(0)) return "0.00";
    return roundMoney(hppDec.mul(multiplier)).toFixed(2);
  } catch {
    return null;
  }
}

/**
 * Mengurai input persentase margin format "32,89" atau "32.89" menjadi string kanonik.
 */
export function parseMarkupPercentInput(raw: string): string | null {
  const cleaned = raw.replace(/%/g, "").replace(/\s+/g, "").trim();
  if (!cleaned) return null;
  if (!/^-?\d+([.,]\d+)?$/.test(cleaned)) return null;
  const normalized = cleaned.replace(",", ".");
  try {
    const dec = new Prisma.Decimal(normalized).toDecimalPlaces(
      2,
      Prisma.Decimal.ROUND_HALF_UP,
    );
    return trimDecimalZeros(dec.toFixed(2));
  } catch {
    return null;
  }
}

export function getPurchaseOrderTypeTone(poType: string): SemanticTone {
  switch (poType) {
    case "NARKOTIKA":
      return "crimson";
    case "PSIKOTROPIKA":
      return "purple";
    case "PREKURSOR":
      return "amber";
    case "OOT":
      return "rose";
    default:
      return "slate";
  }
}

export type ReportPeriodPreset = {
  id: "today" | "7d" | "month" | "30d";
  label: string;
  from: string;
  to: string;
};

function shiftIsoDate(isoDate: string, offsetDays: number): string {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  dt.setUTCDate(dt.getUTCDate() + offsetDays);
  return dt.toISOString().slice(0, 10);
}

/**
 * Menghasilkan preset rentang tanggal laporan deterministik terhadap tanggal acuan (WIB).
 */
export function getReportPeriodPresets(
  todayIso: string = getJakartaTodayIso(),
): ReportPeriodPreset[] {
  const safeToday = /^\d{4}-\d{2}-\d{2}$/.test(todayIso)
    ? todayIso
    : getJakartaTodayIso();
  return [
    { id: "today", label: "Hari Ini", from: safeToday, to: safeToday },
    {
      id: "7d",
      label: "7 Hari",
      from: shiftIsoDate(safeToday, -6),
      to: safeToday,
    },
    {
      id: "month",
      label: "Bulan Ini",
      from: `${safeToday.slice(0, 7)}-01`,
      to: safeToday,
    },
    {
      id: "30d",
      label: "30 Hari",
      from: shiftIsoDate(safeToday, -29),
      to: safeToday,
    },
  ];
}
