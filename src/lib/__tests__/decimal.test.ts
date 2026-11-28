import { describe, expect, it } from "vitest";
import {
  D,
  addTaxExcluded,
  applyDiscount,
  cogsPerBaseUnit,
  fromBaseQty,
  pricePerBaseUnit,
  pricePerPackage,
  purchaseLineTax,
  roundMoney,
  splitTaxIncluded,
  toBaseQty,
} from "@/lib/decimal";

describe("decimal exact arithmetic", () => {
  it("menghindari galat floating-point pada penjumlahan dan perkalian", () => {
    expect(D("0.1").add(D("0.2")).toFixed(2)).toBe("0.30");
    expect(roundMoney(D("1000.005")).toFixed(2)).toBe("1000.01");
  });

  it("mengonversi satuan multi-kemasan (Box -> Strip & Tablet -> Strip)", () => {
    const box = { dividend: "10", divisor: "1" };
    const tablet = { dividend: "1", divisor: "10" };

    expect(toBaseQty("2", box).toFixed(4)).toBe("20.0000");
    expect(fromBaseQty("20", box).toFixed(4)).toBe("2.0000");
    expect(toBaseQty("5", tablet).toFixed(4)).toBe("0.5000");
    expect(fromBaseQty("0.5", tablet).toFixed(4)).toBe("5.0000");
  });

  it("menghitung harga dan HPP per satuan dasar secara eksak", () => {
    const box = { dividend: "10", divisor: "1" };
    expect(pricePerBaseUnit("22000", box).toFixed(2)).toBe("2200.00");
    expect(pricePerPackage("2200", box).toFixed(2)).toBe("22000.00");
    expect(cogsPerBaseUnit("10000", box).toFixed(4)).toBe("1000.0000");
  });

  it("memecah pajak TAX_INCLUDED (PPN 11%) sesuai temuan riset pembelian", () => {
    const { dpp, tax } = splitTaxIncluded("20000", "11");
    expect(dpp.toFixed(4)).toBe("18018.0180");
    expect(tax.toFixed(4)).toBe("1981.9820");
    expect(dpp.add(tax).toFixed(2)).toBe("20000.00");

    const line = purchaseLineTax("10000", "2", "11", "TAX_INCLUDED");
    expect(line.unitTaxValue.toFixed(6)).toBe("990.990991");
    expect(line.lineTaxValue.toFixed(4)).toBe("1981.9820");
    expect(line.dpp.toFixed(4)).toBe("18018.0180");
  });

  it("menghitung pajak TAX_EXCLUDED dan diskon persentase/nominal", () => {
    const excl = addTaxExcluded("10000", "11");
    expect(excl.tax.toFixed(4)).toBe("1100.0000");
    expect(excl.total.toFixed(2)).toBe("11100.00");

    expect(
      applyDiscount("25000", { type: "PERCENT", percentage: "10" }).net.toFixed(2),
    ).toBe("22500.00");
    expect(
      applyDiscount("25000", { type: "FIXED", value: "30000" }).net.toFixed(2),
    ).toBe("0.00");
  });
});
