import {
  DiscountType,
  LostSaleReason,
  PaymentChannelId,
  ReturnSettlementType,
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

export const saleBundleInput = z.object({
  bundleId: z.string().cuid("Paket bundling tidak valid"),
  qty: z.coerce.number().int().min(1, "Qty paket minimal 1").max(100),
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
    discountType: z.enum(DiscountType).default(DiscountType.FIXED),
    discountPercentage: zPercent.default("0"),
    priceDiscount: zMoney.default("0"),
    priceDiscountPoint: zMoney.default("0"),
    additionalCost: zMoney.default("0"),
    roundingCost: zMoney.default("0"),
    priceShipping: zMoney.default("0"),
    priceEmbalase: zMoney.default("0"),
    priceService: zMoney.default("0"),
    enablePkpCalculation: z.boolean().default(false),
    voucherCode: zOptionalText(40),
    notes: zOptionalText(500),
    items: z.array(saleCartItemInput).max(100).default([]),
    bundles: z.array(saleBundleInput).max(20).default([]),
    prescriptionIds: z.array(z.string().cuid()).max(20).default([]),
    payments: z
      .array(salePaymentInput)
      .min(1, "Minimal satu metode pembayaran harus diisi")
      .max(10),
  })
  .superRefine((data, ctx) => {
    if (
      data.items.length === 0 &&
      data.prescriptionIds.length === 0 &&
      data.bundles.length === 0
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["items"],
        message: "Keranjang kasir, paket bundling, atau daftar resep tidak boleh kosong",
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

export const saleReturnItemInput = z.object({
  saleItemId: z.string().cuid("Item struk penjualan wajib dipilih"),
  qty: zQty.refine((v) => D(v).gt(0), "Qty retur harus lebih dari 0"),
  reason: zOptionalText(200),
});

export const saleReturnInput = z.object({
  saleInvoiceId: z.string().cuid("Struk penjualan wajib dipilih"),
  returnDate: zDateOnly,
  settlementType: z.enum(ReturnSettlementType).default(ReturnSettlementType.CASH),
  notes: zOptionalText(500),
  items: z
    .array(saleReturnItemInput)
    .min(1, "Retur penjualan wajib memiliki minimal 1 item")
    .max(100),
});

export const heldSaleCartInput = z.object({
  label: z.string().trim().min(1, "Label antrean tunda wajib diisi").max(120),
  warehouseId: z.string().cuid().optional(),
  customerId: z.string().cuid().nullable().optional(),
  physicianId: z.string().cuid().nullable().optional(),
  payload: z.record(z.string(), z.unknown()),
  grandTotalPreview: zMoney.default("0"),
  itemCount: z.coerce.number().int().min(0).max(500).default(0),
});

export const lostSaleInput = z.object({
  productId: z.string().cuid().nullable().optional(),
  productName: z
    .string()
    .trim()
    .min(2, "Nama produk minimal 2 karakter")
    .max(150),
  packagingLabel: zOptionalText(40),
  requestedQty: zQty.refine((v) => D(v).gt(0), "Qty permintaan harus lebih dari 0"),
  estimatedUnitPrice: zMoney.default("0"),
  reason: z.enum(LostSaleReason).default(LostSaleReason.OUT_OF_STOCK),
  customerId: z.string().cuid().nullable().optional(),
  notes: zOptionalText(300),
  occurredAt: z.string().datetime().optional(),
});

export type SaleInvoiceFormValues = z.input<typeof saleInvoiceInput>;
export type SaleInvoiceInput = z.output<typeof saleInvoiceInput>;
export type SaleListQuery = z.output<typeof saleListQuery>;
export type VoidSaleInput = z.output<typeof voidSaleInput>;
export type SaleReturnInput = z.output<typeof saleReturnInput>;
export type HeldSaleCartInput = z.output<typeof heldSaleCartInput>;
export type LostSaleInput = z.output<typeof lostSaleInput>;
