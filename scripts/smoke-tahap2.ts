/**
 * Smoke test integrasi API Tahap 2 terhadap server Next.js + PostgreSQL lokal.
 * Jalankan: BASE_URL=http://localhost:3000 npx tsx scripts/smoke-tahap2.ts
 */
const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
export {};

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
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function main() {
  // 1. Scan barcode Paracetamol
  const scan = await api<{ data: { id: string; stockTotalBase: string }[] }>(
    "/api/products?q=8991234560011",
  );
  assert(scan.status === 200, `GET barcode status ${scan.status}`);
  assert(scan.body.data.length === 1, `Expected 1 product for barcode, got ${scan.body.data.length}`);
  assert(scan.body.data[0].stockTotalBase === "50.0000", `Expected stock 50.0000, got ${scan.body.data[0].stockTotalBase}`);
  const pcmId = scan.body.data[0].id;

  // 2. Delete Paracetamol (stok > 0) harus ditolak 409 PRODUCT_HAS_STOCK
  const delPcm = await api<{ error: { code: string } }>(`/api/products/${pcmId}`, {
    method: "DELETE",
  });
  assert(delPcm.status === 409 && delPcm.body.error.code === "PRODUCT_HAS_STOCK", "Expected 409 PRODUCT_HAS_STOCK");

  // 3. Ganti satuan dasar Paracetamol harus ditolak 409 BASE_UNIT_LOCKED
  const detailPcm = await api<{ data: Record<string, unknown> }>(`/api/products/${pcmId}`);
  const p = detailPcm.body.data as {
    name: string;
    productType: string;
    sku: string | null;
    barcode: string | null;
    drugClassification: string;
    isPrescriptionRequired: boolean;
    rackLocationId: string | null;
    taxId: string | null;
    categoryIds: string[];
    priceBuyRef: string;
    priceHet: string;
    priceSellType: string;
    salesCommissionType: string;
    salesCommissionValue: string;
    stockMinimum: number;
    stockMaximum: number;
    targetRestockPeriod: number;
    allowedToSell: boolean;
    displayInCatalog: boolean;
    units: { id: string; code: string; label: string; isDefault: boolean; isBpomReportingUnit: boolean; dividend: string; divisor: string }[];
    priceSellTiers: { id: string; unitCode: string; channel: string; value: string; minQty: number | null; membershipCode: string | null; notes: string | null }[];
  };
  const swappedUnits = [
    {
      ...p.units.find((u) => u.code === "key_box")!,
      isDefault: true,
      dividend: "1",
      divisor: "1",
    },
    {
      ...p.units.find((u) => u.code === "key_strip")!,
      isDefault: false,
      dividend: "0.1",
      divisor: "1",
    },
  ];
  const putSwap = await api<{ error: { code: string } }>(`/api/products/${pcmId}`, {
    method: "PUT",
    body: JSON.stringify({
      ...p,
      packagingUnits: swappedUnits,
      priceSellTiers: [
        {
          unitCode: "key_box",
          channel: "OFFLINE",
          value: "2500.00",
          minQty: null,
          membershipCode: null,
          notes: null,
        },
      ],
    }),
  });
  assert(putSwap.status === 409 && putSwap.body.error.code === "BASE_UNIT_LOCKED", `Expected 409 BASE_UNIT_LOCKED, got ${putSwap.status}`);

  // 4. Buat 2 pasien paralel -> kode CUS & EMR harus unik & berurutan, lalu bersihkan
  const [c1, c2] = await Promise.all([
    api<{ data: { id: string; customer: { contactCode: string; medicalRecordCode: string } } }>("/api/contacts", {
      method: "POST",
      body: JSON.stringify({
        contactType: "CUSTOMER",
        name: "Smoke Test Pasien 1",
        customer: { contactCode: "", medicalRecordCode: "" },
      }),
    }),
    api<{ data: { id: string; customer: { contactCode: string; medicalRecordCode: string } } }>("/api/contacts", {
      method: "POST",
      body: JSON.stringify({
        contactType: "CUSTOMER",
        name: "Smoke Test Pasien 2",
        customer: { contactCode: "", medicalRecordCode: "" },
      }),
    }),
  ]);
  assert(c1.status === 201 && c2.status === 201, "Expected 201 for both parallel customers");
  assert(c1.body.data.customer.contactCode !== c2.body.data.customer.contactCode, "CUS codes must differ");
  assert(c1.body.data.customer.medicalRecordCode !== c2.body.data.customer.medicalRecordCode, "EMR codes must differ");

  await Promise.all([
    api(`/api/contacts/${c1.body.data.id}`, { method: "DELETE" }),
    api(`/api/contacts/${c2.body.data.id}`, { method: "DELETE" }),
  ]);

  console.log("Smoke test Tahap 2 LULUS:", {
    pcmStock: scan.body.data[0].stockTotalBase,
    c1: c1.body.data.customer,
    c2: c2.body.data.customer,
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
