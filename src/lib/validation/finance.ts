import {
  CashAccountType,
  CashTransactionCategory,
  CashTransactionType,
  PaymentChannelId,
  PaymentMethod,
} from "@prisma/client";
import { z } from "zod";
import { D } from "@/lib/decimal";
import {
  zDateOnly,
  zMoney,
  zOptionalText,
  zPercent,
} from "@/lib/validation/common";

export const cashAccountCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Kode akun kas minimal 2 karakter")
    .max(30, "Kode akun kas maksimal 30 karakter")
    .regex(/^[A-Z0-9_-]+$/, "Kode hanya boleh huruf, angka, '-' atau '_'"),
  name: z
    .string()
    .trim()
    .min(2, "Nama akun kas minimal 2 karakter")
    .max(100),
  accountType: z.enum(CashAccountType).default(CashAccountType.CASH),
  bankName: zOptionalText(80),
  accountNumber: zOptionalText(60),
  accountHolder: zOptionalText(100),
  openingBalance: zMoney.default("0"),
  isDefault: z.boolean().default(false),
  notes: zOptionalText(300),
});

export const cashAccountUpdateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama akun kas minimal 2 karakter")
    .max(100),
  accountType: z.enum(CashAccountType),
  bankName: zOptionalText(80),
  accountNumber: zOptionalText(60),
  accountHolder: zOptionalText(100),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
  notes: zOptionalText(300),
});

export const cashTransferSchema = z
  .object({
    fromAccountId: z.string().cuid("Akun kas asal wajib dipilih"),
    toAccountId: z.string().cuid("Akun kas tujuan wajib dipilih"),
    amount: zMoney.refine((v) => D(v).gt(0), "Nominal transfer harus > 0"),
    transferDate: zDateOnly,
    notes: zOptionalText(300),
  })
  .refine((d) => d.fromAccountId !== d.toAccountId, {
    path: ["toAccountId"],
    message: "Akun kas asal dan tujuan tidak boleh sama",
  });

export const manualCashTransactionSchema = z.object({
  cashAccountId: z.string().cuid("Akun kas wajib dipilih"),
  transactionType: z.enum([CashTransactionType.IN, CashTransactionType.OUT]),
  category: z.enum([
    CashTransactionCategory.OPERATING_EXPENSE,
    CashTransactionCategory.OTHER_INCOME,
  ]),
  expenseCategory: zOptionalText(80),
  amount: zMoney.refine((v) => D(v).gt(0), "Nominal transaksi harus > 0"),
  transactionDate: zDateOnly,
  description: z
    .string()
    .trim()
    .min(2, "Keterangan transaksi minimal 2 karakter")
    .max(255),
  referenceCode: zOptionalText(80),
});

export const paymentMethodConfigItemSchema = z.object({
  channelId: z.enum(PaymentChannelId),
  label: z.string().trim().min(1, "Label metode wajib diisi").max(60),
  cashAccountId: z.string().cuid().nullable().optional(),
  mdrPercent: zPercent.default("0"),
  isActive: z.boolean().default(true),
  notes: zOptionalText(200),
});

export const paymentMethodConfigsUpdateSchema = z.object({
  items: z
    .array(paymentMethodConfigItemSchema)
    .min(1, "Minimal satu konfigurasi metode pembayaran wajib ada")
    .max(10),
});

export const payablePaymentCreateSchema = z.object({
  purchaseInvoiceId: z.string().cuid("Faktur pembelian wajib dipilih"),
  cashAccountId: z.string().cuid("Akun kas pembayaran wajib dipilih"),
  paymentDate: zDateOnly,
  amount: zMoney.refine((v) => D(v).gt(0), "Nominal pembayaran harus > 0"),
  paymentMethod: z.enum(PaymentMethod).default(PaymentMethod.TRANSFER),
  referenceNo: zOptionalText(80),
  notes: zOptionalText(300),
});

export const receivablePaymentCreateSchema = z.object({
  saleInvoiceId: z.string().cuid("Faktur/struk penjualan wajib dipilih"),
  cashAccountId: z.string().cuid("Akun kas penerima wajib dipilih"),
  paymentDate: zDateOnly,
  amount: zMoney.refine((v) => D(v).gt(0), "Nominal pelunasan harus > 0"),
  channelId: z.enum(PaymentChannelId).default(PaymentChannelId.PETTYCASH),
  referenceNo: zOptionalText(80),
  notes: zOptionalText(300),
});

export type CashAccountCreateInput = z.output<typeof cashAccountCreateSchema>;
export type CashAccountUpdateInput = z.output<typeof cashAccountUpdateSchema>;
export type CashTransferInput = z.output<typeof cashTransferSchema>;
export type ManualCashTransactionInput = z.output<
  typeof manualCashTransactionSchema
>;
export type PaymentMethodConfigsUpdateInput = z.output<
  typeof paymentMethodConfigsUpdateSchema
>;
export type PayablePaymentCreateInput = z.output<
  typeof payablePaymentCreateSchema
>;
export type ReceivablePaymentCreateInput = z.output<
  typeof receivablePaymentCreateSchema
>;
