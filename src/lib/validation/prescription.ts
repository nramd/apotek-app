import { z } from "zod";
import { D } from "@/lib/decimal";
import {
  zDateOnly,
  zMoney,
  zOptionalText,
  zPagination,
  zQty,
} from "@/lib/validation/common";

export const concoctionIngredientInput = z.object({
  productId: z.string().cuid("Produk bahan wajib dipilih"),
  packagingUnitId: z.string().cuid("Satuan bahan wajib dipilih"),
  qty: zQty.refine((v) => D(v).gt(0), "Qty bahan harus lebih dari 0"),
  notes: zOptionalText(150),
});

export const concoctionTemplateInput = z.object({
  name: z.string().trim().min(2, "Nama template racikan minimal 2 karakter").max(120),
  notes: zOptionalText(300),
  outputPackagingKey: z
    .string()
    .trim()
    .min(1, "Kunci kemasan racikan wajib diisi")
    .max(40)
    .default("key_bungkus"),
  outputPackagingName: z
    .string()
    .trim()
    .min(1, "Label kemasan racikan wajib diisi")
    .max(40)
    .default("Bungkus"),
  ingredients: z
    .array(concoctionIngredientInput)
    .min(1, "Template racikan minimal memiliki 1 bahan")
    .max(30),
});

export const prescriptionItemInput = z.object({
  productId: z.string().cuid("Produk wajib dipilih"),
  packagingUnitId: z.string().cuid("Satuan wajib dipilih"),
  qty: zQty.refine((v) => D(v).gt(0), "Qty resep harus lebih dari 0"),
  notes: zOptionalText(200),
});

export const prescriptionConcoctionComponentInput = z.object({
  productId: z.string().cuid("Produk bahan wajib dipilih"),
  packagingUnitId: z.string().cuid("Satuan bahan wajib dipilih"),
  qty: zQty.refine((v) => D(v).gt(0), "Qty total bahan harus lebih dari 0"),
  notes: zOptionalText(150),
});

export const prescriptionConcoctionInput = z.object({
  templateId: z.string().cuid().nullable().optional(),
  name: z.string().trim().min(2, "Nama racikan minimal 2 karakter").max(120),
  notes: zOptionalText(300),
  qty: zQty.refine((v) => D(v).gt(0), "Jumlah racikan harus lebih dari 0"),
  packagingUnitLabel: z
    .string()
    .trim()
    .min(1, "Satuan hasil racikan wajib diisi")
    .max(40)
    .default("Bungkus"),
  components: z
    .array(prescriptionConcoctionComponentInput)
    .min(1, "Racikan wajib memiliki minimal 1 bahan")
    .max(30),
});

const prescriptionRaw = z.object({
  prescriptionDate: zDateOnly,
  name: z.string().trim().min(1).max(120).default("Resep"),
  customerId: z.string().cuid("Pasien wajib dipilih"),
  physicianId: z.string().cuid("Dokter penulis resep wajib dipilih"),
  priceEmbalase: zMoney.default("0"),
  priceService: zMoney.default("0"),
  priceShipping: zMoney.default("0"),
  priceDiscount: zMoney.default("0"),
  notes: zOptionalText(500),
  items: z.array(prescriptionItemInput).max(50).default([]),
  concoctions: z.array(prescriptionConcoctionInput).max(30).default([]),
});

export const prescriptionInput = prescriptionRaw.superRefine((data, ctx) => {
  if (data.items.length === 0 && data.concoctions.length === 0) {
    ctx.addIssue({
      code: "custom",
      path: ["items"],
      message: "Resep wajib berisi minimal 1 obat non-racik atau 1 racikan",
    });
  }
});

export const prescriptionListQuery = zPagination.extend({
  q: z.string().trim().max(100).optional(),
  status: z.enum(["OPEN", "CLOSED", "CANCELLED"]).optional(),
});

export const prescriptionFileItemInput = z.object({
  productId: z.string().cuid("Produk wajib dipilih"),
  packagingUnitId: z.string().cuid("Satuan wajib dipilih"),
  qty: zQty.refine((v) => D(v).gt(0), "Qty resep harus lebih dari 0"),
  text: zOptionalText(200),
  notes: zOptionalText(200),
});

export const prescriptionFileInput = z.object({
  prescriptionDate: zDateOnly,
  rxCategory: z.string().trim().min(1).max(30).default("IN"),
  inputType: z.string().trim().min(1).max(40).default("Teks Digital"),
  iterRx: z.coerce
    .number()
    .int("Batas iter harus bilangan bulat")
    .min(1, "Batas iter minimal 1x")
    .max(12, "Batas iter maksimal 12x")
    .default(1),
  customerId: z.string().cuid("Pasien wajib dipilih"),
  physicianId: z.string().cuid("Dokter penulis resep wajib dipilih"),
  notes: zOptionalText(500),
  items: z
    .array(prescriptionFileItemInput)
    .min(1, "Berkas resep wajib memiliki minimal 1 item obat")
    .max(50),
});

export const redeemPrescriptionFileInput = z.object({
  prescriptionDate: zDateOnly,
  priceEmbalase: zMoney.default("0"),
  priceService: zMoney.default("0"),
  priceShipping: zMoney.default("0"),
  priceDiscount: zMoney.default("0"),
  notes: zOptionalText(500),
  items: z
    .array(
      z.object({
        prescriptionFileItemId: z.string().cuid("Item berkas resep wajib dipilih"),
        qty: zQty.refine((v) => D(v).gt(0), "Qty penebusan harus lebih dari 0"),
      }),
    )
    .min(1, "Minimal 1 item harus ditebus")
    .max(50),
});

export type ConcoctionTemplateFormValues = z.input<typeof concoctionTemplateInput>;
export type ConcoctionTemplateInput = z.output<typeof concoctionTemplateInput>;
export type PrescriptionFormValues = z.input<typeof prescriptionRaw>;
export type PrescriptionInput = z.output<typeof prescriptionInput>;
export type PrescriptionListQuery = z.output<typeof prescriptionListQuery>;
export type PrescriptionFileInput = z.output<typeof prescriptionFileInput>;
export type RedeemPrescriptionFileInput = z.output<typeof redeemPrescriptionFileInput>;
