import { DiscountType, PaymentMethod, TaxType } from "@prisma/client";
import { z } from "zod";
import { D } from "@/lib/decimal";
import {
  zDateOnly,
  zMoney,
  zOptionalText,
  zPagination,
  zPercent,
  zQty,
} from "@/lib/validation/common";

export const purchaseItemInput = z.object({
  productId: z.string().cuid("Produk wajib dipilih"),
  packagingUnitId: z.string().cuid("Satuan beli wajib dipilih"),
  qty: zQty.refine((v) => D(v).gt(0), "Qty beli harus lebih dari 0"),
  baseValue: zMoney,
  discountType: z.enum(DiscountType).default(DiscountType.PERCENT),
  discountPercentage: zPercent.default("0"),
  discountValue: zMoney.default("0"),
  taxId: z.string().cuid().nullable().optional(),
  batchCode: z.string().trim().min(1, "Nomor batch wajib diisi").max(60),
  expireDate: zDateOnly,
});

const purchaseInvoiceRaw = z.object({
  supplierId: z.string().cuid("Supplier wajib dipilih"),
  warehouseId: z.string().cuid("Gudang wajib dipilih"),
  invoiceCode: z.string().trim().min(1, "Nomor faktur wajib diisi").max(60),
  extInvoiceCode: zOptionalText(60),
  poCode: zOptionalText(60),
  invoiceDate: zDateOnly,
  suppliedAt: zDateOnly,
  paymentMethod: z.enum(PaymentMethod),
  paymentDayTerm: z
    .number()
    .int()
    .min(0, "Termin pembayaran tidak boleh negatif")
    .max(365)
    .default(0),
  paymentDueDate: zDateOnly.optional(),
  taxType: z.enum(TaxType).default(TaxType.TAX_INCLUDED),
  enablePkpCalculation: z.boolean().default(false),
  discountType: z.enum(DiscountType).default(DiscountType.PERCENT),
  discountPercentage: zPercent.default("0"),
  discountValue: zMoney.default("0"),
  additionalCostValue: zMoney.default("0"),
  cashbackValue: zMoney.default("0"),
  notes: zOptionalText(500),
  ignoreClosedSessionId: z.boolean().default(false),
  items: z
    .array(purchaseItemInput)
    .min(1, "Faktur wajib memiliki minimal 1 item produk")
    .max(100),
});

export const purchaseInvoiceInput = purchaseInvoiceRaw.superRefine((data, ctx) => {
  if (
    data.paymentMethod === PaymentMethod.KREDIT &&
    data.paymentDueDate &&
    data.paymentDueDate < data.invoiceDate
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["paymentDueDate"],
      message: "Tanggal jatuh tempo tidak boleh sebelum tanggal faktur",
    });
  }
});

export const voidPurchaseInput = z.object({
  voidedNotes: z
    .string()
    .trim()
    .min(3, "Alasan pembatalan faktur minimal 3 karakter")
    .max(500),
});

export const purchaseListQuery = zPagination.extend({
  q: z.string().trim().max(100).optional(),
  paymentMethod: z.enum(PaymentMethod).optional(),
  includeVoided: z.coerce.boolean().default(true),
});

export type PurchaseInvoiceFormValues = z.input<typeof purchaseInvoiceRaw>;
export type PurchaseInvoiceInput = z.output<typeof purchaseInvoiceInput>;
export type PurchaseListQuery = z.output<typeof purchaseListQuery>;
export type VoidPurchaseInput = z.output<typeof voidPurchaseInput>;
