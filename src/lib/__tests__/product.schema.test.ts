import {
  DrugClassification,
  PriceChannel,
  PriceSellType,
  SalesCommissionType,
} from "@prisma/client";
import { describe, expect, it } from "vitest";
import { productInput } from "@/lib/validation/product";

function makeValidProduct(overrides: Record<string, unknown> = {}) {
  return {
    name: "Paracetamol 500mg",
    productType: "Obat",
    sku: "OBT-PCM-500",
    barcode: "8991234560011",
    nie: null,
    manufacturer: "AFI Farma",
    sediaan: "Tablet 500mg",
    zatAktif: "Paracetamol",
    drugClassification: DrugClassification.BIASA,
    isPrescriptionRequired: false,
    indication: null,
    notes: null,
    rackLocationId: null,
    taxId: null,
    categoryIds: [],
    priceBuyRef: "1000.00",
    priceHet: "2500.00",
    priceSellType: PriceSellType.AUTOMATIC,
    salesCommissionType: SalesCommissionType.NONE,
    salesCommissionValue: "0",
    stockMinimum: 10,
    stockMaximum: 100,
    targetRestockPeriod: 7,
    allowedToSell: true,
    displayInCatalog: true,
    packagingUnits: [
      {
        code: "key_strip",
        label: "Strip",
        isDefault: true,
        isBpomReportingUnit: true,
        dividend: "1",
        divisor: "1",
      },
      {
        code: "key_box",
        label: "Box",
        isDefault: false,
        isBpomReportingUnit: false,
        dividend: "10",
        divisor: "1",
      },
    ],
    priceSellTiers: [
      {
        unitCode: "key_strip",
        channel: PriceChannel.OFFLINE,
        value: "2500.00",
        minQty: null,
        membershipCode: null,
        notes: null,
      },
      {
        unitCode: "key_strip",
        channel: PriceChannel.OFFLINE,
        value: "2000.00",
        minQty: 10,
        membershipCode: null,
        notes: null,
      },
      {
        unitCode: "key_box",
        channel: PriceChannel.OFFLINE,
        value: "22000.00",
        minQty: null,
        membershipCode: null,
        notes: null,
      },
    ],
    ignoreBarcodeDuplicatedWarning: false,
    ...overrides,
  };
}

describe("productInput Zod schema", () => {
  it("menerima produk multi-satuan dan tier grosir yang valid", () => {
    const parsed = productInput.safeParse(makeValidProduct());
    expect(parsed.success).toBe(true);
  });

  it("menolak dua satuan dasar atau rasio satuan dasar bukan 1:1 (P1)", () => {
    const twoDefaults = makeValidProduct({
      packagingUnits: [
        { code: "key_strip", label: "Strip", isDefault: true, isBpomReportingUnit: false, dividend: "1", divisor: "1" },
        { code: "key_box", label: "Box", isDefault: true, isBpomReportingUnit: false, dividend: "10", divisor: "1" },
      ],
    });
    expect(productInput.safeParse(twoDefaults).success).toBe(false);

    const badRatioDefault = makeValidProduct({
      packagingUnits: [
        { code: "key_strip", label: "Strip", isDefault: true, isBpomReportingUnit: false, dividend: "10", divisor: "1" },
      ],
    });
    expect(productInput.safeParse(badRatioDefault).success).toBe(false);
  });

  it("menolak tier tanpa harga dasar OFFLINE atau mereferensikan satuan tak dikenal (P4/P5)", () => {
    const unknownUnit = makeValidProduct({
      priceSellTiers: [
        { unitCode: "key_strip", channel: PriceChannel.OFFLINE, value: "2500", minQty: null, membershipCode: null, notes: null },
        { unitCode: "key_botol", channel: PriceChannel.OFFLINE, value: "5000", minQty: null, membershipCode: null, notes: null },
      ],
    });
    expect(productInput.safeParse(unknownUnit).success).toBe(false);

    const noBaseTier = makeValidProduct({
      priceSellTiers: [
        { unitCode: "key_strip", channel: PriceChannel.OFFLINE, value: "2000", minQty: 10, membershipCode: null, notes: null },
      ],
    });
    expect(productInput.safeParse(noBaseTier).success).toBe(false);
  });

  it("menolak harga grosir > harga dasar dan harga > HET untuk golongan obat (P7/P8)", () => {
    const badWholesale = makeValidProduct({
      priceSellTiers: [
        { unitCode: "key_strip", channel: PriceChannel.OFFLINE, value: "2500", minQty: null, membershipCode: null, notes: null },
        { unitCode: "key_strip", channel: PriceChannel.OFFLINE, value: "3000", minQty: 5, membershipCode: null, notes: null },
      ],
    });
    expect(productInput.safeParse(badWholesale).success).toBe(false);

    const aboveHetDrug = makeValidProduct({
      priceHet: "2000.00",
    });
    expect(productInput.safeParse(aboveHetDrug).success).toBe(false);

    // Untuk ALKES diperbolehkan melewati HET di level skema
    const aboveHetAlkes = makeValidProduct({
      drugClassification: DrugClassification.ALKES,
      priceHet: "2000.00",
    });
    expect(productInput.safeParse(aboveHetAlkes).success).toBe(true);
  });

  it("memaksa isPrescriptionRequired = true untuk golongan KERAS/NARKOTIKA (P10)", () => {
    const res = productInput.parse(
      makeValidProduct({
        drugClassification: DrugClassification.KERAS,
        isPrescriptionRequired: false,
      }),
    );
    expect(res.isPrescriptionRequired).toBe(true);
  });
});
