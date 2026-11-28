import { Prisma } from "@prisma/client";
import { D } from "@/lib/decimal";

const currencyFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const plainDecimalFormatters = new Map<number, Intl.NumberFormat>();

function getPlainFormatter(maxFractionDigits: number): Intl.NumberFormat {
  let formatter = plainDecimalFormatters.get(maxFractionDigits);
  if (!formatter) {
    formatter = new Intl.NumberFormat("id-ID", {
      minimumFractionDigits: 0,
      maximumFractionDigits: maxFractionDigits,
    });
    plainDecimalFormatters.set(maxFractionDigits, formatter);
  }
  return formatter;
}

function normalizeCanonical(value: Prisma.Decimal.Value, maxDp?: number): string {
  const dec = D(value);
  const rounded =
    maxDp === undefined
      ? dec
      : dec.toDecimalPlaces(maxDp, Prisma.Decimal.ROUND_HALF_UP);
  return rounded.toFixed();
}

/**
 * Memformat nominal uang ke format Rupiah Indonesia langsung dari string desimal
 * agar bebas dari kehilangan presisi floating-point.
 */
export function formatRupiah(value: Prisma.Decimal.Value): string {
  const canonical = normalizeCanonical(value, 2);
  return currencyFormatter
    .format(canonical as `${number}`)
    .replace(/\u00a0/g, " ");
}

/**
 * Memformat angka ke format Indonesia (pemisah ribuan titik, desimal koma) tanpa simbol mata uang.
 */
export function formatIndonesianNumber(
  value: Prisma.Decimal.Value,
  maxFractionDigits = 2,
): string {
  const canonical = normalizeCanonical(value, maxFractionDigits);
  return getPlainFormatter(maxFractionDigits)
    .format(canonical as `${number}`)
    .replace(/\u00a0/g, " ");
}

/**
 * Memformat kuantitas beserta label satuannya (mis. "50 Strip").
 */
export function formatQty(
  value: Prisma.Decimal.Value,
  unitLabel?: string,
  maxFractionDigits = 4,
): string {
  const formatted = formatIndonesianNumber(value, maxFractionDigits);
  return unitLabel ? `${formatted} ${unitLabel}` : formatted;
}

/**
 * Mengurai input angka format Indonesia ("2.500,50", "Rp 2.500", atau "2500.5")
 * menjadi string desimal kanonik ("2500.50") yang siap divalidasi oleh Prisma.Decimal/Zod.
 * Mengembalikan null bila input tidak valid atau negatif.
 */
export function parseDecimalInput(raw: string, dp = 4): string | null {
  const cleaned = raw.replace(/rp/gi, "").replace(/\s+/g, "").trim();
  if (!cleaned) return null;
  if (cleaned.startsWith("-")) return null;
  if (!/^[0-9.,]+$/.test(cleaned)) return null;

  let normalized = cleaned;
  const commaCount = (cleaned.match(/,/g) ?? []).length;

  if (commaCount > 1) {
    return null;
  }

  if (commaCount === 1) {
    // Format Indonesia: titik sebagai pemisah ribuan, koma sebagai desimal
    const [intPart, fracPart] = cleaned.split(",");
    if (!intPart && !fracPart) return null;
    const strippedInt = intPart.replace(/\./g, "");
    if (!/^\d+$/.test(strippedInt || "0")) return null;
    if (fracPart !== undefined && !/^\d*$/.test(fracPart)) return null;
    normalized = fracPart ? `${strippedInt || "0"}.${fracPart}` : strippedInt || "0";
  } else {
    // Tanpa koma: cek apakah titik dipakai sebagai pemisah ribuan (mis. 2.500 atau 1.000.000)
    const dotParts = cleaned.split(".");
    if (dotParts.length > 2) {
      if (dotParts.some((part, idx) => idx > 0 && part.length !== 3)) {
        return null;
      }
      normalized = dotParts.join("");
    } else if (dotParts.length === 2) {
      const [intPart, fracPart] = dotParts;
      if (
        intPart.length >= 1 &&
        intPart.length <= 3 &&
        fracPart.length === 3 &&
        !/^0\d{2}$/.test(cleaned)
      ) {
        normalized = `${intPart}${fracPart}`;
      }
    }
  }

  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return null;
  }

  try {
    const dec = new Prisma.Decimal(normalized).toDecimalPlaces(
      dp,
      Prisma.Decimal.ROUND_HALF_UP,
    );
    return dec.toFixed();
  } catch {
    return null;
  }
}

/**
 * Mengurai input nominal uang ke string desimal kanonik maksimal 2 desimal.
 */
export function parseRupiahInput(raw: string, dp = 2): string | null {
  return parseDecimalInput(raw, dp);
}
