import { DiscountType, PaymentChannelId } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  productBundleCreateSchema,
  productPromoCreateSchema,
  voucherCreateSchema,
  voucherValidateSchema,
} from "@/lib/validation/promo";
import { saleInvoiceInput } from "@/lib/validation/selling";

const CUID_1 = "cm4k1abc000001abcdef12345";
const CUID_2 = "cm4k1abc000002abcdef12345";

describe("Tahap 9 Promo Validation Schemas", () => {
  it("validasi productBundleCreateSchema & penolakan tanggal terbalik", () => {
    const valid = productBundleCreateSchema.parse({
      code: "paket-sehat",
      name: "Paket Flu Hemat",
      bundlePrice: "15000",
      startsAt: "2026-12-01",
      endsAt: "2026-12-31",
      quota: 50,
      items: [{ productId: CUID_1, packagingUnitId: CUID_2, qty: "2" }],
    });
    expect(valid.code).toBe("PAKET-SEHAT");

    expect(() =>
      productBundleCreateSchema.parse({
        code: "PAKET-ERR",
        name: "Paket Terbalik",
        bundlePrice: "10000",
        startsAt: "2026-12-10",
        endsAt: "2026-12-01",
        items: [{ productId: CUID_1, packagingUnitId: CUID_2, qty: "1" }],
      }),
    ).toThrow();
  });

  it("validasi productPromoCreateSchema & penolakan persen > 100", () => {
    const valid = productPromoCreateSchema.parse({
      code: "disc20",
      name: "Diskon 20%",
      productId: CUID_1,
      discountType: DiscountType.PERCENT,
      discountValue: "20",
      minQty: "2",
      startsAt: "2026-12-01",
      endsAt: "2026-12-15",
      quota: 100,
    });
    expect(valid.code).toBe("DISC20");

    expect(() =>
      productPromoCreateSchema.parse({
        code: "DISC150",
        name: "Invalid",
        productId: CUID_1,
        discountType: DiscountType.PERCENT,
        discountValue: "150",
        startsAt: "2026-12-01",
        endsAt: "2026-12-15",
      }),
    ).toThrow();

    expect(() =>
      productPromoCreateSchema.parse({
        code: "ERR-DATE",
        name: "Invalid date",
        productId: CUID_1,
        discountType: DiscountType.FIXED,
        discountValue: "1000",
        startsAt: "2026-12-10",
        endsAt: "2026-12-01",
      }),
    ).toThrow();
  });

  it("validasi voucherCreateSchema, voucherValidateSchema & saleInvoiceInput dengan bundles+voucherCode", () => {
    const voucher = voucherCreateSchema.parse({
      code: "hemat10",
      name: "Voucher Hemat 10%",
      discountType: DiscountType.PERCENT,
      discountValue: "10",
      maxDiscountValue: "15000",
      minPurchaseAmount: "50000",
      startsAt: "2026-12-01",
      endsAt: "2026-12-31",
      quota: 20,
      maxUsesPerCustomer: 1,
    });
    expect(voucher.code).toBe("HEMAT10");

    const preview = voucherValidateSchema.parse({
      code: "hemat10",
      subtotal: "100000",
    });
    expect(preview.code).toBe("HEMAT10");

    const sale = saleInvoiceInput.parse({
      voucherCode: "HEMAT10",
      bundles: [{ bundleId: CUID_1, qty: 1 }],
      payments: [
        { channelId: PaymentChannelId.PETTYCASH, label: "Tunai", amount: "20000" },
      ],
    });
    expect(sale.bundles).toHaveLength(1);
    expect(sale.voucherCode).toBe("HEMAT10");
  });
});
