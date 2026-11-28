import { PriceChannel, PriceSellType } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { resolveSellTierPrice } from "@/lib/selling-pricing";

const stripUnit = { id: "u_strip", isDefault: true, dividend: "1", divisor: "1" };
const boxUnit = { id: "u_box", isDefault: false, dividend: "10", divisor: "1" };

const sampleTiers = [
  {
    id: "t_strip_base",
    packagingUnitId: "u_strip",
    channel: PriceChannel.OFFLINE,
    value: "2500.00",
    minQty: null,
    membershipCode: null,
  },
  {
    id: "t_strip_grosir",
    packagingUnitId: "u_strip",
    channel: PriceChannel.OFFLINE,
    value: "2000.00",
    minQty: 10,
    membershipCode: null,
  },
  {
    id: "t_box_base",
    packagingUnitId: "u_box",
    channel: PriceChannel.OFFLINE,
    value: "22000.00",
    minQty: null,
    membershipCode: null,
  },
];

describe("resolveSellTierPrice", () => {
  it("memilih harga dasar jika qty < minQty dan harga grosir jika qty >= minQty", () => {
    const retail = resolveSellTierPrice({
      priceSellType: PriceSellType.AUTOMATIC,
      unit: stripUnit,
      allUnits: [stripUnit, boxUnit],
      tiers: sampleTiers,
      qty: "5",
    });
    expect(retail.tierId).toBe("t_strip_base");
    expect(retail.priceSellPerPackage.toFixed(2)).toBe("2500.00");
    expect(retail.isWholesaleTier).toBe(false);

    const wholesale = resolveSellTierPrice({
      priceSellType: PriceSellType.AUTOMATIC,
      unit: stripUnit,
      allUnits: [stripUnit, boxUnit],
      tiers: sampleTiers,
      qty: "10",
    });
    expect(wholesale.tierId).toBe("t_strip_grosir");
    expect(wholesale.priceSellPerPackage.toFixed(2)).toBe("2000.00");
    expect(wholesale.isWholesaleTier).toBe(true);
  });

  it("menghitung harga kemasan dan harga satuan dasar untuk satuan Box", () => {
    const box = resolveSellTierPrice({
      priceSellType: PriceSellType.AUTOMATIC,
      unit: boxUnit,
      allUnits: [stripUnit, boxUnit],
      tiers: sampleTiers,
      qty: "1",
    });
    expect(box.tierId).toBe("t_box_base");
    expect(box.priceSellPerPackage.toFixed(2)).toBe("22000.00");
    expect(box.priceSellBase.toFixed(2)).toBe("2200.00");
  });
});
