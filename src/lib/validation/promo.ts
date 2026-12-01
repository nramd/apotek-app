import { DiscountType } from "@prisma/client";
import { z } from "zod";
import { D } from "@/lib/decimal";
import {
  zDateOnly,
  zMoney,
  zOptionalText,
  zQty,
} from "@/lib/validation/common";

export const bundleItemInput = z.object({
  productId: z.string().cuid("Produk komponen wajib dipilih"),
  packagingUnitId: z.string().cuid("Satuan komponen wajib dipilih"),
  qty: zQty.refine((v) => D(v).gt(0), "Qty komponen harus > 0"),
});

export const productBundleCreateSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .min(2, "Kode paket minimal 2 karakter")
      .max(30)
      .regex(/^[A-Z0-9_-]+$/, "Kode hanya boleh huruf, angka, '-' atau '_'"),
    name: z
      .string()
      .trim()
      .min(2, "Nama paket bundling minimal 2 karakter")
      .max(120),
    description: zOptionalText(300),
    bundlePrice: zMoney.refine(
      (v) => D(v).gt(0),
      "Harga paket bundling harus > 0",
    ),
    startsAt: zDateOnly.nullable().optional(),
    endsAt: zDateOnly.nullable().optional(),
    quota: z.coerce.number().int().min(1).max(100000).nullable().optional(),
    isActive: z.boolean().default(true),
    items: z
      .array(bundleItemInput)
      .min(1, "Paket minimal memiliki 1 komponen")
      .max(20),
  })
  .superRefine((data, ctx) => {
    if (data.startsAt && data.endsAt && data.endsAt < data.startsAt) {
      ctx.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "Tanggal selesai tidak boleh sebelum tanggal mulai",
      });
    }
  });

export const productPromoCreateSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .min(2, "Kode promo minimal 2 karakter")
      .max(30)
      .regex(/^[A-Z0-9_-]+$/, "Kode hanya boleh huruf, angka, '-' atau '_'"),
    name: z.string().trim().min(2, "Nama promo minimal 2 karakter").max(120),
    productId: z.string().cuid("Produk wajib dipilih"),
    packagingUnitId: z.string().cuid().nullable().optional(),
    discountType: z.enum(DiscountType).default(DiscountType.PERCENT),
    discountValue: zMoney.refine((v) => D(v).gt(0), "Nilai diskon harus > 0"),
    minQty: zQty.refine((v) => D(v).gt(0), "Minimal qty harus > 0").default("1"),
    startsAt: zDateOnly,
    endsAt: zDateOnly,
    quota: z.coerce.number().int().min(1).max(100000).nullable().optional(),
    isActive: z.boolean().default(true),
    notes: zOptionalText(300),
  })
  .superRefine((data, ctx) => {
    if (data.endsAt < data.startsAt) {
      ctx.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "Tanggal selesai tidak boleh sebelum tanggal mulai",
      });
    }
    if (
      data.discountType === DiscountType.PERCENT &&
      D(data.discountValue).gt(100)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["discountValue"],
        message: "Diskon persentase maksimal 100%",
      });
    }
  });

export const voucherCreateSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .min(2, "Kode voucher minimal 2 karakter")
      .max(40)
      .regex(/^[A-Z0-9_-]+$/, "Kode hanya boleh huruf, angka, '-' atau '_'"),
    name: z.string().trim().min(2, "Nama voucher minimal 2 karakter").max(120),
    discountType: z.enum(DiscountType).default(DiscountType.PERCENT),
    discountValue: zMoney.refine((v) => D(v).gt(0), "Nilai voucher harus > 0"),
    maxDiscountValue: zMoney
      .refine((v) => D(v).gt(0), "Maksimal potongan harus > 0")
      .nullable()
      .optional(),
    minPurchaseAmount: zMoney.default("0"),
    requireCustomer: z.boolean().default(false),
    membershipCode: zOptionalText(30),
    startsAt: zDateOnly,
    endsAt: zDateOnly,
    quota: z.coerce.number().int().min(1).max(100000).nullable().optional(),
    maxUsesPerCustomer: z.coerce
      .number()
      .int()
      .min(1)
      .max(1000)
      .nullable()
      .optional(),
    isActive: z.boolean().default(true),
    notes: zOptionalText(300),
  })
  .superRefine((data, ctx) => {
    if (data.endsAt < data.startsAt) {
      ctx.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "Tanggal selesai tidak boleh sebelum tanggal mulai",
      });
    }
    if (
      data.discountType === DiscountType.PERCENT &&
      D(data.discountValue).gt(100)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["discountValue"],
        message: "Voucher persentase maksimal 100%",
      });
    }
  });

export const promoToggleActiveSchema = z.object({
  isActive: z.boolean(),
});

export const voucherValidateSchema = z.object({
  code: z.string().trim().toUpperCase().min(1, "Kode voucher wajib diisi").max(40),
  subtotal: zMoney.default("0"),
  customerId: z.string().cuid().nullable().optional(),
});

export type ProductBundleCreateInput = z.output<typeof productBundleCreateSchema>;
export type ProductPromoCreateInput = z.output<typeof productPromoCreateSchema>;
export type VoucherCreateInput = z.output<typeof voucherCreateSchema>;
export type VoucherValidateInput = z.output<typeof voucherValidateSchema>;
