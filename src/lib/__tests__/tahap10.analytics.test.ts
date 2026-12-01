import { describe, expect, it } from "vitest";
import {
  classifyParetoAbc,
  computeDefectaSuggestion,
  computePriceMargin,
} from "@/lib/analytics-math";
import { toCsv, toExcelXml } from "@/lib/export-table";
import {
  bulkPriceUpdateSchema,
  defectaAutoPoSchema,
} from "@/lib/validation/analytics";

describe("Tahap 10 — Analytics Math, Export & Schemas", () => {
  it("mengklasifikasikan Pareto A-B-C dengan urutan & kumulatif tepat", () => {
    const res = classifyParetoAbc([
      { id: "p3", name: "Item C", value: "40.00" },
      { id: "p1", name: "Item A1", value: "600.00" },
      { id: "p2", name: "Item A2", value: "200.00" },
      { id: "p4", name: "Item B", value: "120.00" },
      { id: "p5", name: "Item Zero", value: "0.00" },
    ]);

    expect(res.total).toBe("960.00");
    expect(res.items[0]?.id).toBe("p1");
    expect(res.items[0]?.paretoClass).toBe("A"); // 62.50%
    expect(res.items[1]?.id).toBe("p2");
    expect(res.items[1]?.paretoClass).toBe("B"); // 83.33% > 80% && <= 95%
    expect(res.items[2]?.id).toBe("p4");
    expect(res.items[2]?.paretoClass).toBe("C"); // 95.83% > 95%
    expect(res.items[4]?.paretoClass).toBe("C");
  });

  it("menghitung saran defecta & status CRITICAL/LOW/SAFE", () => {
    const crit = computeDefectaSuggestion({
      currentStockBase: "5",
      stockMinimum: "10",
      soldQtyPeriod: "90",
      periodDays: 30,
      leadTimeDays: 5,
      targetCoverageDays: 14,
    });
    // avgDaily = 3/hari, daysOfSupply = 1.7 hari <= 5 -> CRITICAL
    // targetStock = max(10, 3 * (5 + 14) = 57) -> order = 57 - 5 = 52
    expect(crit.status).toBe("CRITICAL");
    expect(crit.daysOfSupply).toBe("1.7");
    expect(crit.suggestedOrderQty).toBe("52");

    const safe = computeDefectaSuggestion({
      currentStockBase: "100",
      stockMinimum: "10",
      soldQtyPeriod: "30",
      periodDays: 30,
      leadTimeDays: 3,
      targetCoverageDays: 14,
    });
    expect(safe.status).toBe("SAFE");
    expect(safe.suggestedOrderQty).toBe("0");
  });

  it("mengevaluasi margin harga LOSS, THIN, HEALTHY & harga saran", () => {
    const loss = computePriceMargin({
      costBase: "10000",
      sellBase: "9000",
      minMarginPercent: 15,
    });
    expect(loss.status).toBe("LOSS");
    expect(loss.marginAmount).toBe("-1000.00");

    const thin = computePriceMargin({
      costBase: "8500",
      sellBase: "9500",
      minMarginPercent: 15,
    });
    // margin = 1000/9500 = 10.53% < 15%
    expect(thin.status).toBe("THIN");
    expect(thin.suggestedSellPrice).toBe("10000.00"); // 8500 / 0.85

    const healthy = computePriceMargin({
      costBase: "8000",
      sellBase: "10000",
      minMarginPercent: 15,
    });
    expect(healthy.status).toBe("HEALTHY");
    expect(healthy.marginPercent).toBe("20.00");
  });

  it("menghasilkan CSV ber-BOM & Excel XML valid dengan escaping aman", () => {
    const csv = toCsv(
      ["Produk", "Catatan", "Nominal"],
      [['Paracetamol, 500mg', 'Isi "10"', 25000]],
    );
    expect(csv.startsWith("\uFEFFProduk,Catatan,Nominal")).toBe(true);
    expect(csv).toContain('"Paracetamol, 500mg"');
    expect(csv).toContain('"Isi ""10"""');

    const xls = toExcelXml("Laporan & Uji", ["Nama", "Nilai"], [["Obat <A>", 1500]]);
    expect(xls).toContain('ss:Name="Laporan &amp; Uji"');
    expect(xls).toContain('<Data ss:Type="String">Obat &lt;A&gt;</Data>');
    expect(xls).toContain('<Data ss:Type="Number">1500</Data>');
  });

  it("memvalidasi skema bulkPriceUpdateSchema & defectaAutoPoSchema", () => {
    const validId = "cm00000000000000000000001";
    const bulkOk = bulkPriceUpdateSchema.safeParse({
      items: [
        {
          productId: validId,
          packagingUnitId: validId,
          newSellingPrice: "12500.00",
        },
      ],
    });
    expect(bulkOk.success).toBe(true);

    const bulkBad = bulkPriceUpdateSchema.safeParse({
      items: [
        {
          productId: validId,
          packagingUnitId: validId,
          newSellingPrice: "0",
        },
      ],
    });
    expect(bulkBad.success).toBe(false);

    const poOk = defectaAutoPoSchema.safeParse({
      supplierId: validId,
      warehouseId: validId,
      items: [
        {
          productId: validId,
          packagingUnitId: validId,
          qtyOrdered: "10",
          estimatedUnitPrice: "5000.00",
        },
      ],
    });
    expect(poOk.success).toBe(true);
  });
});
