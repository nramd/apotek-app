import { z } from "zod";
import { zDateOnly, zMoney, zOptionalText } from "@/lib/validation/common";

const zOptionalDate = z
  .union([zDateOnly, z.literal("")])
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();

const zPrefixCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{2,10}$/, "Prefiks kode harus 2–10 karakter alfanumerik");

export const apotekProfileUpdateSchema = z.object({
  apotekName: z
    .string()
    .trim()
    .min(2, "Nama apotek minimal 2 karakter")
    .max(120)
    .optional(),
  timezone: z.string().trim().min(2).max(20).optional(),
  phone: zOptionalText(40),
  email: z
    .union([z.string().trim().email("Format email tidak valid").max(120), z.literal("")])
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional(),
  address: zOptionalText(500),
  province: zOptionalText(100),
  regency: zOptionalText(100),
  district: zOptionalText(100),
  village: zOptionalText(100),
  postalCode: zOptionalText(20),
  operatingHours: zOptionalText(160),
  npwp: zOptionalText(40),
  nib: zOptionalText(40),
  siaNumber: zOptionalText(80),
  siaExpiredAt: zOptionalDate,
  ownerName: zOptionalText(120),
  ownerPhone: zOptionalText(40),
  apjName: zOptionalText(120),
  apjPhone: zOptionalText(40),
  apjStraNumber: zOptionalText(80),
  apjSipaNumber: zOptionalText(80),
  apjSipaExpiredAt: zOptionalDate,
  apingName: zOptionalText(120),
  apingSipaNumber: zOptionalText(80),
  bankName: zOptionalText(80),
  bankBranch: zOptionalText(80),
  bankAccountName: zOptionalText(120),
  bankAccountNumber: zOptionalText(60),
  enablePkp: z.boolean().optional(),
  hideVoidedByDefault: z.boolean().optional(),
  closingBookDate: zOptionalDate,
  saleCodePrefix: zPrefixCode.optional(),
  purchaseCodePrefix: zPrefixCode.optional(),
  receiptHeader: zOptionalText(500),
  receiptFooter: zOptionalText(500),
  receiptPaperSize: z.enum(["58mm", "80mm"]).optional(),
  etiquetteFooter: zOptionalText(500),
});

export type ApotekProfileUpdateInput = z.infer<typeof apotekProfileUpdateSchema>;

export const cashierSessionOpenSchema = z.object({
  openingCash: zMoney,
  notes: zOptionalText(500),
});

export type CashierSessionOpenInput = z.infer<typeof cashierSessionOpenSchema>;

export const cashierSessionCloseSchema = z.object({
  closingCashActual: zMoney,
  notes: zOptionalText(500),
});

export type CashierSessionCloseInput = z.infer<typeof cashierSessionCloseSchema>;
