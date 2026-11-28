import { z } from "zod";
import { D } from "@/lib/decimal";

/**
 * Skema string desimal non-negatif dengan batas digit integer dan skala desimal sesuai kolom PostgreSQL.
 */
function decimalString(intDigits: number, dp: number, label = "Angka") {
  return z
    .string()
    .trim()
    .regex(
      new RegExp(`^\\d{1,${intDigits}}(\\.\\d{1,${dp}})?$`),
      `${label} tidak valid (maksimal ${dp} angka desimal)`,
    );
}

/** Nominal uang: @db.Decimal(18, 2) */
export const zMoney = decimalString(16, 2, "Nominal");

/** Kuantitas/HPP: @db.Decimal(18, 4) */
export const zQty = decimalString(14, 4, "Kuantitas");

/** Rasio konversi satuan (> 0): @db.Decimal(18, 6) */
export const zRatio = decimalString(12, 6, "Rasio").refine(
  (v) => D(v).gt(0),
  "Harus lebih dari 0",
);

/** Persentase (0..100): @db.Decimal(5, 2) */
export const zPercent = decimalString(3, 2, "Persentase").refine(
  (v) => D(v).gte(0) && D(v).lte(100),
  "Harus di antara 0 dan 100",
);

export function zOptionalText(max = 255) {
  return z
    .string()
    .trim()
    .max(max, `Maksimal ${max} karakter`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();
}

export const zDateOnly = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD");

export const zPhone = z
  .string()
  .trim()
  .regex(/^(\+62|62|0)\d{7,13}$/, "Nomor telepon tidak valid");

export const zPagination = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
