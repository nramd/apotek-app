import { DiscountType, PaymentMethod, TaxType } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  purchaseInvoiceInput,
  voidPurchaseInput,
} from "@/lib/validation/purchasing";

const SAMPLE_CUID_1 = "cmx0es819000iv9gxlgywvg58";
const SAMPLE_CUID_2 = "cmx0es819000iv9gxlgywvg59";
const SAMPLE_CUID_3 = "cmx0es819000iv9gxlgywvg60";
const SAMPLE_CUID_4 = "cmx0es819000iv9gxlgywvg61";

function makeValidPurchase(overrides: Record<string, unknown> = {}) {
  return {
    supplierId: SAMPLE_CUID_1,
    warehouseId: SAMPLE_CUID_2,
    invoiceCode: "FAK-261128-001",
    poCode: "apt.sa/001/28112026",
    invoiceDate: "2026-11-28",
    suppliedAt: "2026-11-28",
    paymentMethod: PaymentMethod.KREDIT,
    paymentDayTerm: 30,
    taxType: TaxType.TAX_INCLUDED,
    enablePkpCalculation: false,
    discountType: DiscountType.PERCENT,
    discountPercentage: "0",
    discountValue: "0",
    additionalCostValue: "0",
    cashbackValue: "0",
    notes: "",
    items: [
      {
        productId: SAMPLE_CUID_3,
        packagingUnitId: SAMPLE_CUID_4,
        qty: "2",
        baseValue: "10000.00",
        discountType: DiscountType.PERCENT,
        discountPercentage: "0",
        discountValue: "0",
        taxId: null,
        batchCode: "BATCH-001",
        expireDate: "2028-11-28",
      },
    ],
    ...overrides,
  };
}

describe("purchasing Zod schema", () => {
  it("menerima faktur pembelian kredit multi-satuan yang valid", () => {
    const res = purchaseInvoiceInput.safeParse(makeValidPurchase());
    expect(res.success).toBe(true);
  });

  it("menolak qty <= 0, termin negatif, atau tanggal jatuh tempo < tanggal faktur", () => {
    const badQty = makeValidPurchase({
      items: [
        {
          productId: SAMPLE_CUID_3,
          packagingUnitId: SAMPLE_CUID_4,
          qty: "0",
          baseValue: "10000.00",
          batchCode: "B1",
          expireDate: "2028-01-01",
        },
      ],
    });
    expect(purchaseInvoiceInput.safeParse(badQty).success).toBe(false);

    const badTerm = makeValidPurchase({ paymentDayTerm: -5 });
    expect(purchaseInvoiceInput.safeParse(badTerm).success).toBe(false);

    const badDue = makeValidPurchase({
      invoiceDate: "2026-11-28",
      paymentDueDate: "2026-11-20",
    });
    expect(purchaseInvoiceInput.safeParse(badDue).success).toBe(false);
  });

  it("mewajibkan alasan minimal 3 karakter saat void faktur", () => {
    expect(voidPurchaseInput.safeParse({ voidedNotes: "ab" }).success).toBe(
      false,
    );
    expect(
      voidPurchaseInput.safeParse({ voidedNotes: "Salah input nomor batch" })
        .success,
    ).toBe(true);
  });
});
