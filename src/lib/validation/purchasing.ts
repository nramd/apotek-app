import {
  DiscountType,
  PaymentMethod,
  PurchaseInvoiceStatus,
  PurchaseOrderStatus,
  PurchaseOrderType,
  ReturnSettlementType,
  TaxType,
} from "@prisma/client";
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
  purchaseOrderId: z.string().cuid().nullable().optional(),
  status: z.enum(PurchaseInvoiceStatus).default(PurchaseInvoiceStatus.POSTED),
  invoiceImagesSrc: z
    .array(z.string().trim().min(1).max(300))
    .max(5)
    .default([]),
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
  status: z.enum(PurchaseInvoiceStatus).optional(),
  includeVoided: z.coerce.boolean().default(true),
});

export const purchaseOrderItemInput = z.object({
  productId: z.string().cuid("Produk wajib dipilih"),
  packagingUnitId: z.string().cuid("Satuan wajib dipilih"),
  qtyOrdered: zQty.refine((v) => D(v).gt(0), "Qty pesanan harus lebih dari 0"),
  estimatedUnitPrice: zMoney.default("0"),
  notes: zOptionalText(200),
});

export const purchaseOrderInput = z.object({
  poType: z.enum(PurchaseOrderType).default(PurchaseOrderType.REGULER),
  supplierId: z.string().cuid("Supplier wajib dipilih"),
  warehouseId: z.string().cuid("Gudang wajib dipilih"),
  orderDate: zDateOnly,
  expectedDate: zDateOnly.nullable().optional(),
  status: z.enum([PurchaseOrderStatus.DRAFT, PurchaseOrderStatus.SENT]).default(PurchaseOrderStatus.SENT),
  notes: zOptionalText(500),
  items: z
    .array(purchaseOrderItemInput)
    .min(1, "Surat Pesanan wajib memiliki minimal 1 item")
    .max(100),
});

export const purchaseOrderStatusInput = z.object({
  status: z.enum([PurchaseOrderStatus.SENT, PurchaseOrderStatus.CANCELLED]),
});

export const purchaseReturnItemInput = z.object({
  purchaseInvoiceItemId: z.string().cuid("Item faktur pembelian wajib dipilih"),
  qty: zQty.refine((v) => D(v).gt(0), "Qty retur harus lebih dari 0"),
  reason: zOptionalText(200),
});

export const purchaseReturnInput = z.object({
  purchaseInvoiceId: z.string().cuid("Faktur pembelian wajib dipilih"),
  returnDate: zDateOnly,
  settlementType: z.enum(ReturnSettlementType).default(ReturnSettlementType.CREDIT_NOTE),
  notes: zOptionalText(500),
  items: z
    .array(purchaseReturnItemInput)
    .min(1, "Retur pembelian wajib memiliki minimal 1 item")
    .max(100),
});

export type PurchaseInvoiceFormValues = z.input<typeof purchaseInvoiceRaw>;
export type PurchaseInvoiceInput = z.output<typeof purchaseInvoiceInput>;
export type PurchaseListQuery = z.output<typeof purchaseListQuery>;
export type VoidPurchaseInput = z.output<typeof voidPurchaseInput>;
export type PurchaseOrderInput = z.output<typeof purchaseOrderInput>;
export type PurchaseOrderStatusInput = z.output<typeof purchaseOrderStatusInput>;
export type PurchaseReturnInput = z.output<typeof purchaseReturnInput>;
