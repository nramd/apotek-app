import { PaymentChannelId } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { saleInvoiceInput, voidSaleInput } from "@/lib/validation/selling";

const CUID_1 = "cmx0es819000iv9gxlgywvg58";
const CUID_2 = "cmx0es819000iv9gxlgywvg59";

describe("selling Zod schema", () => {
  it("menerima transaksi POS dengan split payment termasuk slot bernilai 0", () => {
    const parsed = saleInvoiceInput.safeParse({
      items: [
        {
          productId: CUID_1,
          packagingUnitId: CUID_2,
          qty: "10",
          discountPerPackage: "0",
        },
      ],
      payments: [
        {
          channelId: PaymentChannelId.PETTYCASH,
          label: "Uang Tunai",
          amount: "20000.00",
        },
        {
          channelId: PaymentChannelId.CREDIT,
          label: "Kredit",
          amount: "0",
        },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it("menolak keranjang kosong atau semua pembayaran bernilai 0", () => {
    const emptyCart = saleInvoiceInput.safeParse({
      items: [],
      payments: [
        {
          channelId: PaymentChannelId.PETTYCASH,
          label: "Uang Tunai",
          amount: "10000",
        },
      ],
    });
    expect(emptyCart.success).toBe(false);

    const zeroPay = saleInvoiceInput.safeParse({
      items: [{ productId: CUID_1, packagingUnitId: CUID_2, qty: "1" }],
      payments: [
        {
          channelId: PaymentChannelId.PETTYCASH,
          label: "Uang Tunai",
          amount: "0",
        },
      ],
    });
    expect(zeroPay.success).toBe(false);
  });

  it("mewajibkan alasan pembatalan minimal 3 karakter saat void struk", () => {
    expect(voidSaleInput.safeParse({ voidedNotes: "ok" }).success).toBe(false);
    expect(
      voidSaleInput.safeParse({ voidedNotes: "Pelanggan batal membeli" }).success,
    ).toBe(true);
  });
});
