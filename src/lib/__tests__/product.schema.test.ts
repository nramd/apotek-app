import {
  DrugClassification,
  PriceChannel,
  PriceSellType,
  SalesCommissionType,
} from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  computeBaseHppFromBuyPrice,
  computeMarkupPercentExact,
  computePackageHpp,
  computeSellPriceFromMarkup,
  formatUnitRatioPlain,
  parseMarkupPercentInput,
  sortUnitOptions,
  toUnitCodeSlug,
} from "@/lib/pharmacy-semantics";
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

  it("otomatis menandai satuan dasar sebagai unit BPOM saat tidak dicentang manual di UI", () => {
    const res = productInput.parse(
      makeValidProduct({
        packagingUnits: [
          { code: "key_strip", label: "Strip", isDefault: true, dividend: "1", divisor: "1" },
          { code: "key_box", label: "Box", isDefault: false, dividend: "10", divisor: "1" },
        ],
      }),
    );
    expect(res.packagingUnits[0].isBpomReportingUnit).toBe(true);
    expect(res.packagingUnits[1].isBpomReportingUnit).toBe(false);
  });
});

describe("kalkulator dua arah HPP & Margin (%)", () => {
  it("menghitung HPP per kemasan sesuai rasio satuan", () => {
    expect(computePackageHpp("2800", { dividend: "1", divisor: "1" })).toBe("2800.00");
    expect(computePackageHpp("2800", { dividend: "10", divisor: "1" })).toBe("28000.00");
    expect(computePackageHpp("0", { dividend: "10", divisor: "1" })).toBe("0.00");
  });

  it("menghitung harga jual dari margin (%) dan sebaliknya dengan Decimal eksak", () => {
    expect(computeSellPriceFromMarkup("77.88", "40")).toBe("109.03");
    expect(computeSellPriceFromMarkup("77.88", "8")).toBe("84.11");
    expect(computeSellPriceFromMarkup("77.88", "32.89")).toBe("103.49");
    expect(computeSellPriceFromMarkup("0", "25")).toBeNull();

    expect(computeMarkupPercentExact("2800", "3500")).toBe("25");
    expect(computeMarkupPercentExact("28000", "30800")).toBe("10");
    expect(computeMarkupPercentExact("2800", "2520")).toBe("-10");
    expect(computeMarkupPercentExact("0", "3500")).toBeNull();
  });

  it("mengurai input persen format koma maupun titik", () => {
    expect(parseMarkupPercentInput("32,89")).toBe("32.89");
    expect(parseMarkupPercentInput("32.89%")).toBe("32.89");
    expect(parseMarkupPercentInput("-5,5")).toBe("-5.5");
    expect(parseMarkupPercentInput("")).toBeNull();
    expect(parseMarkupPercentInput("abc")).toBeNull();
  });

  it("menghitung HPP satuan jual dasar dari harga beli distributor dan angka konversi", () => {
    expect(computeBaseHppFromBuyPrice("28000", "10")).toBe("2800.00");
    // Referensi apotek: 1 Box = 700 Tablet, HPP Box = Rp 54.514,53 -> Rp 77,88 / Tablet
    const baseTablet = computeBaseHppFromBuyPrice("54514.53", "700");
    expect(baseTablet).toBe("77.88");
    expect(computeSellPriceFromMarkup(baseTablet, "40")).toBe("109.03");
    expect(computeSellPriceFromMarkup(baseTablet, "8")).toBe("84.11");
    expect(computeBaseHppFromBuyPrice("28000", "0")).toBe("0.00");
    expect(computeBaseHppFromBuyPrice("0", "10")).toBe("0.00");
  });

  it("membuat slug kode satuan kanonik dari nama satuan", () => {
    expect(toUnitCodeSlug("Box")).toBe("key_box");
    expect(toUnitCodeSlug("Strip")).toBe("key_strip");
    expect(toUnitCodeSlug("Box Besar")).toBe("key_box_besar");
  });

  it("memformat rasio satuan dividend/divisor dan mengurutkan opsi satuan beli vs jual", () => {
    expect(formatUnitRatioPlain("12.000000", "1.000000")).toBe("12");
    expect(formatUnitRatioPlain("10.5000", "1")).toBe("10.5");
    expect(formatUnitRatioPlain("1", "12")).toBe("0.0833");

    const buyList = sortUnitOptions(["Ampul", "Strip", "Box", "box", "Dus"], "buy");
    expect(buyList[0]).toBe("Box");
    expect(buyList[1]).toBe("Dus");
    expect(buyList.filter((x) => x.toLowerCase() === "box")).toHaveLength(1);

    const sellList = sortUnitOptions(["Box", "Ampul", "Tablet", "Strip"], "sell");
    expect(sellList[0]).toBe("Strip");
    expect(sellList[1]).toBe("Tablet");
  });
});
