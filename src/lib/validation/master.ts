import { z } from "zod";
import { zOptionalText, zPercent } from "@/lib/validation/common";

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Nama kategori wajib diisi").max(80),
});

export type CategoryInput = z.infer<typeof categorySchema>;

export const unitCatalogSchema = z.object({
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{2,40}$/, "Kode satuan hanya huruf kecil, angka, dan garis bawah")
    .optional(),
  label: z.string().trim().min(1, "Label satuan wajib diisi").max(40),
  isActive: z.boolean().default(true),
});

export type UnitCatalogInput = z.infer<typeof unitCatalogSchema>;

export const warehouseSchema = z.object({
  code: zOptionalText(40),
  name: z.string().trim().min(2, "Nama gudang minimal 2 karakter").max(80),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export type WarehouseInput = z.infer<typeof warehouseSchema>;

export const rackLocationSchema = z.object({
  warehouseId: z.string().trim().min(1, "Gudang wajib dipilih"),
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_-]{2,50}$/, "Kode rak hanya huruf kecil, angka, - atau _")
    .optional(),
  name: z.string().trim().min(1, "Nama rak wajib diisi").max(80),
});

export type RackLocationInput = z.infer<typeof rackLocationSchema>;

export const customerCategorySchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{2,20}$/, "Kode kategori 2–20 karakter huruf/angka"),
  name: z.string().trim().min(2, "Nama kategori minimal 2 karakter").max(80),
  defaultDiscountPercent: zPercent,
  notes: zOptionalText(255),
  isActive: z.boolean().default(true),
});

export type CustomerCategoryInput = z.infer<typeof customerCategorySchema>;

export const taxSchema = z.object({
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_-]{2,30}$/, "Kode pajak hanya huruf kecil, angka, - atau _"),
  label: z.string().trim().min(2, "Label pajak wajib diisi").max(80),
  percentage: zPercent,
  accountPathForSales: zOptionalText(120),
  accountPathForPurchase: zOptionalText(120),
  notes: zOptionalText(255),
  isActive: z.boolean().default(true),
});

export type TaxInput = z.infer<typeof taxSchema>;
