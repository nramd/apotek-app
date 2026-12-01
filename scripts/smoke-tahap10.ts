/**
 * Smoke test integrasi API Tahap 10 (Multi-Dashboard, Laporan, Export & Analisis Bisnis)
 * Jalankan: BASE_URL=http://localhost:3001 npx tsx scripts/smoke-tahap10.ts
 */
import { Prisma } from "@prisma/client";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
export {};

async function apiJson<T>(
  reqPath: string,
  init?: RequestInit,
): Promise<{ status: number; body: T; headers: Headers }> {
  const res = await fetch(`${BASE_URL}${reqPath}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const text = await res.text();
  const body = text ? (JSON.parse(text) as T) : ({} as T);
  return { status: res.status, body, headers: res.headers };
}

async function apiText(reqPath: string): Promise<{
  status: number;
  text: string;
  contentType: string;
}> {
  const res = await fetch(`${BASE_URL}${reqPath}`);
  const text = await res.text();
  return {
    status: res.status,
    text,
    contentType: res.headers.get("content-type") ?? "",
  };
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function main() {
  // 1. Laporan Laba-Rugi Keuangan
  const plRes = await apiJson<{
    data: {
      from: string;
      to: string;
      netSalesRevenue: string;
      netCogs: string;
      grossProfit: string;
      netProfit: string;
    };
  }>("/api/reports/profit-loss");
  assert(
    plRes.status === 200 &&
      typeof plRes.body.data.netSalesRevenue === "string" &&
      typeof plRes.body.data.netProfit === "string",
    `Profit-Loss endpoint failed: ${JSON.stringify(plRes.body)}`,
  );

  // 2. Kartu Stok: pastikan identitas Awal + Masuk - Keluar = Akhir eksak
  const scRes = await apiJson<{
    data: {
      summaryRows: {
        productId: string;
        productName: string;
        openingQty: string;
        qtyIn: string;
        qtyOut: string;
        closingQty: string;
      }[];
    };
  }>("/api/reports/stock-card");
  assert(
    scRes.status === 200 && scRes.body.data.summaryRows.length > 0,
    "Stock card endpoint failed or empty",
  );
  for (const row of scRes.body.data.summaryRows) {
    const calcClosing = new Prisma.Decimal(row.openingQty)
      .add(row.qtyIn)
      .sub(row.qtyOut)
      .toDecimalPlaces(4);
    assert(
      calcClosing.eq(new Prisma.Decimal(row.closingQty)),
      `Stock card equation mismatch on ${row.productName}: ${row.openingQty} + ${row.qtyIn} - ${row.qtyOut} != ${row.closingQty}`,
    );
  }

  // 3. Export CSV & Excel (.xls)
  const [csvPl, xlsPl, csvSc] = await Promise.all([
    apiText("/api/reports/export?type=laba-rugi&format=csv"),
    apiText("/api/reports/export?type=laba-rugi&format=xls"),
    apiText("/api/reports/export?type=kartu-stok&format=csv"),
  ]);
  assert(
    csvPl.status === 200 &&
      csvPl.contentType.includes("text/csv") &&
      csvPl.text.includes("Omzet Bruto Penjualan"),
    `CSV export laba-rugi failed: status=${csvPl.status}, ct=${csvPl.contentType}`,
  );
  assert(
    xlsPl.status === 200 &&
      xlsPl.contentType.includes("application/vnd.ms-excel") &&
      xlsPl.text.includes("<Workbook") &&
      xlsPl.text.includes("Omzet Bruto Penjualan"),
    `Excel XML export laba-rugi failed: status=${xlsPl.status}, ct=${xlsPl.contentType}`,
  );
  assert(
    csvSc.status === 200 &&
      csvSc.contentType.includes("text/csv") &&
      csvSc.text.includes("Stok Awal"),
    "CSV export kartu-stok failed",
  );

  // 4. Analisis Pareto A-B-C
  const paretoRes = await apiJson<{
    data: {
      classSummary: { paretoClass: string; skuCount: number }[];
      rows: { id: string; paretoClass: string }[];
    };
  }>("/api/analytics/pareto");
  assert(
    paretoRes.status === 200 && paretoRes.body.data.classSummary.length === 3,
    "Pareto analytics failed",
  );

  // 5. Analisis Defecta & Auto-PO
  const defectaRes = await apiJson<{
    data: {
      rows: {
        productId: string;
        defaultUnitId: string;
        lastBuyPrice: string;
      }[];
      suppliers: { id: string }[];
      warehouses: { id: string }[];
    };
  }>("/api/analytics/defecta");
  assert(
    defectaRes.status === 200 && defectaRes.body.data.rows.length > 0,
    "Defecta analytics failed",
  );
  const firstDefRow = defectaRes.body.data.rows[0]!;
  const supplierId = defectaRes.body.data.suppliers[0]?.id;
  const warehouseId = defectaRes.body.data.warehouses[0]?.id;
  assert(supplierId && warehouseId, "Supplier & Warehouse required for Auto-PO test");

  const autoPoRes = await apiJson<{
    data: { id: string; poCode: string; status: string };
  }>("/api/analytics/defecta/auto-po", {
    method: "POST",
    body: JSON.stringify({
      supplierId,
      warehouseId,
      poType: "REGULER",
      notes: "Auto-PO dari smoke test tahap 10",
      items: [
        {
          productId: firstDefRow.productId,
          packagingUnitId: firstDefRow.defaultUnitId,
          qtyOrdered: "5",
          estimatedUnitPrice: firstDefRow.lastBuyPrice,
        },
      ],
    }),
  });
  assert(
    autoPoRes.status === 201 && autoPoRes.body.data.poCode.startsWith("PO-"),
    `Auto-PO creation failed: ${JSON.stringify(autoPoRes.body)}`,
  );

  // 6. Analisis Harga & Update Harga Massal (lalu kembalikan harga awal)
  const pricingRes = await apiJson<{
    data: {
      rows: {
        productId: string;
        defaultUnitId: string;
        currentSellPrice: string;
      }[];
    };
  }>("/api/analytics/pricing?minMarginPercent=15");
  assert(
    pricingRes.status === 200 && pricingRes.body.data.rows.length > 0,
    "Pricing analysis failed",
  );
  const targetProd = pricingRes.body.data.rows[0]!;
  const origPrice = new Prisma.Decimal(targetProd.currentSellPrice);
  const testPrice = origPrice.gt(0)
    ? origPrice.add(500).toFixed(2)
    : "5500.00";

  const bulkUpd1 = await apiJson<{ data: { updatedCount: number } }>(
    "/api/analytics/pricing/bulk-update",
    {
      method: "POST",
      body: JSON.stringify({
        items: [
          {
            productId: targetProd.productId,
            packagingUnitId: targetProd.defaultUnitId,
            newSellingPrice: testPrice,
          },
        ],
      }),
    },
  );
  assert(
    bulkUpd1.status === 200 && bulkUpd1.body.data.updatedCount === 1,
    `Bulk price update failed: ${JSON.stringify(bulkUpd1.body)}`,
  );

  const pricingCheck = await apiJson<{
    data: { rows: { productId: string; currentSellPrice: string }[] };
  }>("/api/analytics/pricing");
  const updatedRow = pricingCheck.body.data.rows.find(
    (r) => r.productId === targetProd.productId,
  );
  assert(
    updatedRow?.currentSellPrice === testPrice,
    `Updated sell price mismatch: expected ${testPrice}, got ${updatedRow?.currentSellPrice}`,
  );

  // Restore original price
  if (origPrice.gt(0)) {
    const bulkRestore = await apiJson<{ data: { updatedCount: number } }>(
      "/api/analytics/pricing/bulk-update",
      {
        method: "POST",
        body: JSON.stringify({
          items: [
            {
              productId: targetProd.productId,
              packagingUnitId: targetProd.defaultUnitId,
              newSellingPrice: origPrice.toFixed(2),
            },
          ],
        }),
      },
    );
    assert(bulkRestore.status === 200, "Failed restoring original price");
  }

  console.log("✅ SMOKE TEST TAHAP 10 PASSED:", {
    netSalesRevenue: plRes.body.data.netSalesRevenue,
    netProfit: plRes.body.data.netProfit,
    stockCardProducts: scRes.body.data.summaryRows.length,
    paretoProducts: paretoRes.body.data.rows.length,
    createdAutoPo: autoPoRes.body.data.poCode,
    testedPriceProduct: targetProd.productId,
  });
}

main().catch((err) => {
  console.error("❌ SMOKE TEST TAHAP 10 FAILED:", err);
  process.exit(1);
});
