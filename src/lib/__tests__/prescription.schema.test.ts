import { describe, expect, it } from "vitest";
import {
  concoctionTemplateInput,
  prescriptionInput,
} from "@/lib/validation/prescription";
import { saleInvoiceInput } from "@/lib/validation/selling";

const C1 = "cmx0es819000iv9gxlgywvg58";
const C2 = "cmx0es819000iv9gxlgywvg59";
const C3 = "cmx0es819000iv9gxlgywvg60";

describe("prescription & concoction Zod schemas", () => {
  it("menerima template racikan dengan minimal 1 bahan", () => {
    const valid = concoctionTemplateInput.safeParse({
      name: "Puyer Demam Anak",
      notes: "3 x 1 bungkus sesudah makan",
      ingredients: [
        { productId: C1, packagingUnitId: C2, qty: "0.5000", notes: "Haluskan" },
      ],
    });
    expect(valid.success).toBe(true);

    const empty = concoctionTemplateInput.safeParse({
      name: "Kosong",
      ingredients: [],
    });
    expect(empty.success).toBe(false);
  });

  it("mewajibkan minimal 1 item obat atau 1 racikan pada resep", () => {
    const emptyRx = prescriptionInput.safeParse({
      prescriptionDate: "2026-11-28",
      customerId: C1,
      physicianId: C2,
      items: [],
      concoctions: [],
    });
    expect(emptyRx.success).toBe(false);

    const validRx = prescriptionInput.safeParse({
      prescriptionDate: "2026-11-28",
      customerId: C1,
      physicianId: C2,
      concoctions: [
        {
          name: "Racikan Demam",
          qty: "10",
          packagingUnitLabel: "Bungkus",
          components: [{ productId: C1, packagingUnitId: C3, qty: "5" }],
        },
      ],
    });
    expect(validRx.success).toBe(true);
  });

  it("mengizinkan checkout POS hanya dengan prescriptionIds tanpa item bebas", () => {
    const rxCheckout = saleInvoiceInput.safeParse({
      items: [],
      prescriptionIds: [C1],
      payments: [{ channelId: "PETTYCASH", label: "Uang Tunai", amount: "15000" }],
    });
    expect(rxCheckout.success).toBe(true);
  });
});
