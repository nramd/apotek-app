import {
  CashAccountType,
  CashTransactionCategory,
  CashTransactionType,
  PaymentChannelId,
  PaymentMethod,
} from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  cashAccountCreateSchema,
  cashTransferSchema,
  manualCashTransactionSchema,
  payablePaymentCreateSchema,
  paymentMethodConfigsUpdateSchema,
  receivablePaymentCreateSchema,
} from "@/lib/validation/finance";

const CUID_1 = "cm4k1abc000001abcdef12345";
const CUID_2 = "cm4k1abc000002abcdef12345";

describe("Tahap 8 Finance Validation Schemas", () => {
  it("validasi pembuatan akun kas & transfer antar kas (tolak akun sama & nominal <= 0)", () => {
    const acc = cashAccountCreateSchema.parse({
      code: "kas_cadangan",
      name: "Kas Cadangan",
      accountType: CashAccountType.CASH,
      openingBalance: "250000.00",
    });
    expect(acc.code).toBe("KAS_CADANGAN");

    const trf = cashTransferSchema.parse({
      fromAccountId: CUID_1,
      toAccountId: CUID_2,
      amount: "100000",
      transferDate: "2026-12-01",
    });
    expect(trf.amount).toBe("100000");

    expect(() =>
      cashTransferSchema.parse({
        fromAccountId: CUID_1,
        toAccountId: CUID_1,
        amount: "100000",
        transferDate: "2026-12-01",
      }),
    ).toThrow();

    expect(() =>
      cashTransferSchema.parse({
        fromAccountId: CUID_1,
        toAccountId: CUID_2,
        amount: "0",
        transferDate: "2026-12-01",
      }),
    ).toThrow();
  });

  it("validasi buku kas beban operasional / pemasukan lain & MDR payment method", () => {
    const tx = manualCashTransactionSchema.parse({
      cashAccountId: CUID_1,
      transactionType: CashTransactionType.OUT,
      category: CashTransactionCategory.OPERATING_EXPENSE,
      expenseCategory: "Listrik & Air",
      amount: "350000",
      transactionDate: "2026-12-01",
      description: "Bayar tagihan listrik bulan ini",
    });
    expect(tx.expenseCategory).toBe("Listrik & Air");

    const cfg = paymentMethodConfigsUpdateSchema.parse({
      items: [
        {
          channelId: PaymentChannelId.QRIS,
          label: "QRIS",
          cashAccountId: CUID_1,
          mdrPercent: "0.70",
          isActive: true,
        },
      ],
    });
    expect(cfg.items[0].mdrPercent).toBe("0.70");

    expect(() =>
      paymentMethodConfigsUpdateSchema.parse({
        items: [
          {
            channelId: PaymentChannelId.QRIS,
            label: "QRIS",
            mdrPercent: "120",
          },
        ],
      }),
    ).toThrow();
  });

  it("validasi pembayaran utang (AP) & pelunasan piutang (AR)", () => {
    const ap = payablePaymentCreateSchema.parse({
      purchaseInvoiceId: CUID_1,
      cashAccountId: CUID_2,
      paymentDate: "2026-12-01",
      amount: "500000",
      paymentMethod: PaymentMethod.TRANSFER,
      referenceNo: "TRF-001",
    });
    expect(ap.paymentMethod).toBe(PaymentMethod.TRANSFER);

    const ar = receivablePaymentCreateSchema.parse({
      saleInvoiceId: CUID_1,
      cashAccountId: CUID_2,
      paymentDate: "2026-12-01",
      amount: "150000",
      channelId: PaymentChannelId.PETTYCASH,
    });
    expect(ar.channelId).toBe(PaymentChannelId.PETTYCASH);

    expect(() =>
      payablePaymentCreateSchema.parse({
        purchaseInvoiceId: CUID_1,
        cashAccountId: CUID_2,
        paymentDate: "2026-12-01",
        amount: "0",
      }),
    ).toThrow();
  });
});
