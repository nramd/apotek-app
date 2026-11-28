import { describe, expect, it } from "vitest";
import {
  formatIndonesianNumber,
  formatQty,
  formatRupiah,
  parseDecimalInput,
  parseRupiahInput,
} from "@/lib/currency";

describe("currency & number formatting", () => {
  it("memformat Rupiah dari string desimal tanpa kehilangan presisi", () => {
    expect(formatRupiah("2500")).toBe("Rp 2.500");
    expect(formatRupiah("2500.5")).toBe("Rp 2.500,5");
    expect(formatRupiah("2500.50")).toBe("Rp 2.500,5");
    expect(formatRupiah("999999999999999.99")).toBe(
      "Rp 999.999.999.999.999,99",
    );
  });

  it("memformat angka Indonesia & kuantitas bersatuan", () => {
    expect(formatIndonesianNumber("10000.25")).toBe("10.000,25");
    expect(formatQty("50", "Strip")).toBe("50 Strip");
  });

  it("mengurai input format Indonesia dan desimal kanonik", () => {
    expect(parseRupiahInput("Rp 2.500,50")).toBe("2500.5");
    expect(parseRupiahInput("2.500")).toBe("2500");
    expect(parseRupiahInput("1.000.000")).toBe("1000000");
    expect(parseRupiahInput("2500.75")).toBe("2500.75");
    expect(parseDecimalInput("0.1", 6)).toBe("0.1");
    expect(parseDecimalInput("1,25", 4)).toBe("1.25");
    expect(parseRupiahInput("-500")).toBeNull();
    expect(parseRupiahInput("abc")).toBeNull();
    expect(parseRupiahInput("")).toBeNull();
  });
});
