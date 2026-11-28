/**
 * Smoke test integrasi modul Pembelian & Penerimaan Faktur terhadap PostgreSQL lokal.
 * Jalankan saat server berjalan: npx tsx scripts/smoke-tahap3-purchasing.ts
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const prisma = new PrismaClient();

async function api<T>(path: string, init?: RequestInit): Promise<{ status: number; body: T }> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const text = await res.text();
  const body = text ? (JSON.parse(text) as T) : ({} as T);
  return { status: res.status, body };
}

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function main() {
  const apotek = await prisma.apotek.findUniqueOrThrow({
    where: { code: "APT-001" },
  });
  const warehouse = await prisma.warehouse.findFirstOrThrow({
    where: { apotekId: apotek.id, isDefault: true },
  });
  const taxPpn = await prisma.tax.findFirstOrThrow({
    where: { apotekId: apotek.id, code: "ppn" },
  });
  const pcm = await prisma.product.findFirstOrThrow({
    where: { apotekId: apotek.id, sku: "OBT-PCM-500" },
    include: { packagingUnits: true },
  });
  const boxUnit = pcm.packagingUnits.find((u) => u.code === "key_box");
  assert(boxUnit, "Paracetamol key_box unit not found");

  // 1. Buat supplier sementara
  const supRes = await api<{ data: { id: string } }>("/api/contacts", {
    method: "POST",
    body: JSON.stringify({
      contactType: "SUPPLIER",
      name: "Smoke PBF Sementara",
      supplier: {
        pbfCode: "PBF-SMK",
        creditPaymentDueInDays: 30,
        minimalOrder: "10000",
        returnBeforeExpiredInMonths: 3,
      },
    }),
  });
  assert(supRes.status === 201, `Create supplier status ${supRes.status}`);
  const supplierId = supRes.body.data.id;

  const uniqueInvoiceCode = `SMK-${Date.now()}`;
  let invoiceId = "";

  try {
    // 2. Buat faktur pembelian 2 Box @ Rp 10.000 TAX_INCLUDED
    const createRes = await api<{
      data: {
        id: string;
        grandTotal: string;
        paymentDueDate: string;
        items: {
          baseQty: string;
          cogsValue: string;
          unitTaxValue: string;
          lineTaxValue: string;
        }[];
        ledgerEntries: { debit: string; credit: string }[];
      };
    }>("/api/purchasing", {
      method: "POST",
      body: JSON.stringify({
        supplierId,
        warehouseId: warehouse.id,
        invoiceCode: uniqueInvoiceCode,
        poCode: "PO-SMK-01",
        invoiceDate: "2026-11-28",
        suppliedAt: "2026-11-28",
        paymentMethod: "KREDIT",
        paymentDayTerm: 30,
        taxType: "TAX_INCLUDED",
        enablePkpCalculation: false,
        items: [
          {
            productId: pcm.id,
            packagingUnitId: boxUnit!.id,
            qty: "2",
            baseValue: "10000.00",
            taxId: taxPpn.id,
            batchCode: "SMK-BATCH-01",
            expireDate: "2029-11-28",
          },
        ],
      }),
    });

    assert(createRes.status === 201, `Create purchase status ${createRes.status}`);
    const inv = createRes.body.data;
    invoiceId = inv.id;

    assert(inv.grandTotal === "20000.00", `grandTotal ${inv.grandTotal}`);
    assert(inv.paymentDueDate === "2026-12-28", `dueDate ${inv.paymentDueDate}`);
    assert(inv.items[0].baseQty === "20.0000", `baseQty ${inv.items[0].baseQty}`);
    assert(inv.items[0].cogsValue === "1000.0000", `cogs ${inv.items[0].cogsValue}`);
    assert(
      inv.items[0].unitTaxValue === "990.990991",
      `unitTax ${inv.items[0].unitTaxValue}`,
    );
    assert(
      inv.items[0].lineTaxValue === "1981.9820",
      `lineTax ${inv.items[0].lineTaxValue}`,
    );

    // 3. Cek stok naik menjadi 70.0000
    const prodAfter = await api<{ data: { stockTotalBase: string }[] }>(
      "/api/products?q=8991234560011",
    );
    assert(
      prodAfter.body.data[0].stockTotalBase === "70.0000",
      `Expected stock 70.0000, got ${prodAfter.body.data[0].stockTotalBase}`,
    );

    // 4. Cek duplikasi faktur -> 409 INVOICE_DUPLICATE
    const dupRes = await api<{ error: { code: string } }>("/api/purchasing", {
      method: "POST",
      body: JSON.stringify({
        supplierId,
        warehouseId: warehouse.id,
        invoiceCode: uniqueInvoiceCode,
        invoiceDate: "2026-11-28",
        suppliedAt: "2026-11-28",
        paymentMethod: "TUNAI",
        items: [
          {
            productId: pcm.id,
            packagingUnitId: boxUnit!.id,
            qty: "1",
            baseValue: "10000.00",
            batchCode: "SMK-BATCH-02",
            expireDate: "2029-11-28",
          },
        ],
      }),
    });
    assert(
      dupRes.status === 409 && dupRes.body.error.code === "INVOICE_DUPLICATE",
      `Expected 409 INVOICE_DUPLICATE, got ${dupRes.status}`,
    );

    // 5. Void faktur -> stok kembali ke 50.0000 & ledger pembalik dibuat
    const voidRes = await api<{
      data: {
        isVoided: boolean;
        items: { lotQtyRemaining: string | null }[];
        ledgerEntries: unknown[];
      };
    }>(`/api/purchasing/${invoiceId}/void`, {
      method: "POST",
      body: JSON.stringify({ voidedNotes: "Pembersihan smoke test" }),
    });
    assert(voidRes.status === 200 && voidRes.body.data.isVoided, "Expected void success");
    assert(
      voidRes.body.data.items[0].lotQtyRemaining === "0.0000",
      "Expected lot remaining 0 after void",
    );
    assert(
      voidRes.body.data.ledgerEntries.length === 4,
      `Expected 4 ledger entries (2 original + 2 reversal), got ${voidRes.body.data.ledgerEntries.length}`,
    );

    const prodRestored = await api<{ data: { stockTotalBase: string }[] }>(
      "/api/products?q=8991234560011",
    );
    assert(
      prodRestored.body.data[0].stockTotalBase === "50.0000",
      `Expected stock restored to 50.0000, got ${prodRestored.body.data[0].stockTotalBase}`,
    );

    // 6. Double void ditolak 409
    const doubleVoid = await api<{ error: { code: string } }>(
      `/api/purchasing/${invoiceId}/void`,
      {
        method: "POST",
        body: JSON.stringify({ voidedNotes: "Void ulang" }),
      },
    );
    assert(
      doubleVoid.status === 409 && doubleVoid.body.error.code === "ALREADY_VOIDED",
      "Expected 409 ALREADY_VOIDED",
    );

    console.log("Smoke test Pembelian Tahap 3 LULUS:", {
      invoiceCode: uniqueInvoiceCode,
      grandTotal: inv.grandTotal,
      cogsValue: inv.items[0].cogsValue,
      stockAfterCreate: prodAfter.body.data[0].stockTotalBase,
      stockAfterVoid: prodRestored.body.data[0].stockTotalBase,
    });
  } finally {
    if (invoiceId) {
      await prisma.stockMutation.deleteMany({ where: { purchaseInvoiceId: invoiceId } });
      await prisma.stockLot.deleteMany({
        where: { purchaseInvoiceItem: { purchaseInvoiceId: invoiceId } },
      });
      await prisma.priceBuyHistory.deleteMany({ where: { supplierId } });
      await prisma.purchaseInvoice.delete({ where: { id: invoiceId } });
    }
    await prisma.contact.delete({ where: { id: supplierId } });
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
