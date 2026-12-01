import { DrugClassification } from "@prisma/client";
import { z } from "zod";
import { zDateOnly, zMoney, zOptionalText, zQty } from "@/lib/validation/common";

export const productImportRowSchema = z.object({
  lineNumber: z.coerce.number().int().min(1).optional(),
  name: z.string().trim().min(2, "Nama produk minimal 2 karakter").max(200),
  sku: zOptionalText(60),
  barcode: zOptionalText(60),
  drugClassification: z
    .enum(DrugClassification)
    .default(DrugClassification.BIASA),
  unitCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(1, "Kode satuan wajib diisi")
    .max(20)
    .default("PCS"),
  unitLabel: z.string().trim().min(1).max(40).default("Pcs"),
  buyPrice: zMoney.default("0"),
  sellPrice: zMoney.default("0"),
  hetPrice: zMoney.default("0"),
  stockMinimum: z.coerce.number().int().min(0).default(0),
  categoryName: zOptionalText(80),
  initialStock: zQty.default("0"),
  batchCode: zOptionalText(60),
  expireDate: zDateOnly.nullable().optional(),
});

export const productImportBatchSchema = z.object({
  warehouseId: z.string().cuid("Gudang tidak valid").optional(),
  skipDuplicateSku: z.boolean().default(true),
  rows: z
    .array(productImportRowSchema)
    .min(1, "Minimal 1 baris produk untuk diimpor")
    .max(500, "Maksimal 500 baris dalam sekali import"),
});

export type ProductImportRowInput = z.output<typeof productImportRowSchema>;
export type ProductImportBatchInput = z.output<typeof productImportBatchSchema>;
