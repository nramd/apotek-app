import { PaymentChannelId } from "@prisma/client";
import { z } from "zod";
import { D } from "@/lib/decimal";
import {
  zDateOnly,
  zMoney,
  zOptionalText,
  zPagination,
  zQty,
} from "@/lib/validation/common";

export const saleCartItemInput = z.object({
  productId: z.string().cuid("Produk wajib dipilih"),
  packagingUnitId: z.string().cuid("Satuan jual wajib dipilih"),
  qty: zQty.refine((v) => D(v).gt(0), "Qty jual harus lebih dari 0"),
  discountPerPackage: zMoney.default("0"),
  manualPricePerPackage: zMoney.optional(),
  notes: zOptionalText(200),
});

export const salePaymentInput = z.object({
  channelId: z.enum(PaymentChannelId),
  label: z.string().trim().min(1).max(60),
  amount: zMoney,
  paymentDueDate: zDateOnly.nullable().optional(),
  qrisRef: zOptionalText(100),
});

export const saleInvoiceInput = z
  .object({
    warehouseId: z.string().cuid().optional(),
    sessionId: z.string().cuid().optional(),
    ignoreClosedSessionId: z.boolean().default(false),
    ignoreMinimumEdWarning: z.boolean().default(false),
    extInvoiceCode: zOptionalText(60),
    customerId: z.string().cuid().nullable().optional(),
    physicianId: z.string().cuid().nullable().optional(),
    priceDiscount: zMoney.default("0"),
    priceDiscountPoint: zMoney.default("0"),
    additionalCost: zMoney.default("0"),
    roundingCost: zMoney.default("0"),
    priceShipping: zMoney.default("0"),
    priceEmbalase: zMoney.default("0"),
    priceService: zMoney.default("0"),
    enablePkpCalculation: z.boolean().default(false),
    notes: zOptionalText(500),
    items: z.array(saleCartItemInput).max(100).default([]),
    prescriptionIds: z.array(z.string().cuid()).max(20).default([]),
    payments: z
      .array(salePaymentInput)
      .min(1, "Minimal satu metode pembayaran harus diisi")
      .max(10),
  })
  .superRefine((data, ctx) => {
    if (data.items.length === 0 && data.prescriptionIds.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["items"],
        message: "Keranjang kasir atau daftar resep yang ditebus tidak boleh kosong",
      });
    }
    const activePayments = data.payments.filter((p) => D(p.amount).gt(0));
    if (activePayments.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["payments"],
        message: "Total pembayaran harus lebih dari 0",
      });
    }
  });

export const voidSaleInput = z.object({
  voidedNotes: z
    .string()
    .trim()
    .min(3, "Alasan pembatalan struk minimal 3 karakter")
    .max(500),
});

export const saleListQuery = zPagination.extend({
  q: z.string().trim().max(100).optional(),
  includeVoided: z.coerce.boolean().default(true),
});

export type SaleInvoiceFormValues = z.input<typeof saleInvoiceInput>;
export type SaleInvoiceInput = z.output<typeof saleInvoiceInput>;
export type SaleListQuery = z.output<typeof saleListQuery>;
export type VoidSaleInput = z.output<typeof voidSaleInput>;
