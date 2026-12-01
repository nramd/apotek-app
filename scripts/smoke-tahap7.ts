/**
 * Smoke test integrasi API Tahap 7 terhadap server Next.js + PostgreSQL lokal.
 * Jalankan: BASE_URL=http://localhost:3001 npx tsx scripts/smoke-tahap7.ts
 */
import { unlink } from "node:fs/promises";
import path from "node:path";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
export {};

async function api<T>(
  reqPath: string,
  init?: RequestInit,
): Promise<{ status: number; body: T }> {
  const res = await fetch(`${BASE_URL}${reqPath}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const text = await res.text();
  const body = text ? (JSON.parse(text) as T) : ({} as T);
  return { status: res.status, body };
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function getProductStock(productId: string): Promise<number> {
  const res = await api<{
    data: {
      stockLots: { qtyRemaining: string }[];
    };
  }>(`/api/products/${productId}`);
  assert(res.status === 200, `GET /api/products/${productId} failed`);
  return res.body.data.stockLots.reduce(
    (sum, lot) => sum + Number(lot.qtyRemaining),
    0,
  );
}

async function main() {
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const suffix = Date.now().toString().slice(-5);

  // 1. Lookup supplier, warehouse, product, customer, physician
  const [whRes, supRes, custRes, docRes, prodRes] = await Promise.all([
    api<{ data: { id: string; isDefault: boolean }[] }>("/api/warehouses"),
    api<{ data: { id: string; name: string }[] }>("/api/contacts?type=SUPPLIER"),
    api<{ data: { id: string; name: string }[] }>("/api/contacts?type=CUSTOMER"),
    api<{ data: { id: string; name: string }[] }>("/api/contacts?type=PHYSICIAN"),
    api<{ data: { id: string; name: string }[] }>("/api/products"),
  ]);

  assert(whRes.status === 200 && whRes.body.data.length > 0, "Warehouses missing");
  assert(prodRes.status === 200 && prodRes.body.data.length > 0, "Products missing");

  const mainWh = whRes.body.data.find((w) => w.isDefault) ?? whRes.body.data[0];

  let supplier = supRes.status === 200 ? supRes.body.data[0] : undefined;
  if (!supplier) {
    const createSup = await api<{ data: { id: string; name: string } }>(
      "/api/contacts",
      {
        method: "POST",
        body: JSON.stringify({
          contactType: "SUPPLIER",
          name: `PBF Smoke ${suffix}`,
          address: "Jl. Industri Farmasi No. 1",
          supplier: { creditPaymentDueInDays: 30 },
        }),
      },
    );
    assert(createSup.status === 201, "Auto-create supplier failed");
    supplier = createSup.body.data;
  }

  let customer = custRes.status === 200 ? custRes.body.data[0] : undefined;
  if (!customer) {
    const createCust = await api<{ data: { id: string; name: string } }>(
      "/api/contacts",
      {
        method: "POST",
        body: JSON.stringify({
          contactType: "CUSTOMER",
          name: `Pasien Smoke ${suffix}`,
          address: "Jl. Sehat No. 10",
          customer: { totalReceivableLimit: "500000" },
        }),
      },
    );
    assert(createCust.status === 201, "Auto-create customer failed");
    customer = createCust.body.data;
  }

  let physician = docRes.status === 200 ? docRes.body.data[0] : undefined;
  if (!physician) {
    const createDoc = await api<{ data: { id: string; name: string } }>(
      "/api/contacts",
      {
        method: "POST",
        body: JSON.stringify({
          contactType: "PHYSICIAN",
          name: `dr. Smoke ${suffix}`,
          address: "Jl. Klinik Medika No. 5",
          physician: { sip: `SIP-SMK-${suffix}`, specialization: "Umum" },
        }),
      },
    );
    assert(createDoc.status === 201, "Auto-create physician failed");
    physician = createDoc.body.data;
  }
  const productSummary =
    prodRes.body.data.find((p) => p.name.toLowerCase().includes("paracetamol")) ??
    prodRes.body.data[0];

  const prodDetailRes = await api<{
    data: {
      id: string;
      name: string;
      units: { id: string; isDefault: boolean; label: string }[];
    };
  }>(`/api/products/${productSummary.id}`);
  assert(prodDetailRes.status === 200, "GET product detail failed");
  const defaultUnit =
    prodDetailRes.body.data.units.find((u) => u.isDefault) ??
    prodDetailRes.body.data.units[0];
  assert(defaultUnit, "Default packaging unit missing");

  const startQty = await getProductStock(productSummary.id);

  // 2. Uji upload & fetch foto faktur
  const minimalPng = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    "base64",
  );
  const fd = new FormData();
  fd.append("file", new Blob([minimalPng], { type: "image/png" }), "test-faktur.png");
  const uploadResRaw = await fetch(`${BASE_URL}/api/uploads/invoice-image`, {
    method: "POST",
    body: fd,
  });
  assert(uploadResRaw.status === 201, `Upload image failed: ${uploadResRaw.status}`);
  const uploadJson = (await uploadResRaw.json()) as {
    data: { url: string; filename: string };
  };
  const fetchImgRes = await fetch(`${BASE_URL}${uploadJson.data.url}`);
  assert(fetchImgRes.status === 200, `Fetch uploaded image failed: ${fetchImgRes.status}`);

  // 3. PO -> Draft Faktur -> Post Faktur
  const poRes = await api<{ data: { id: string; poCode: string; status: string } }>(
    "/api/purchasing/orders",
    {
      method: "POST",
      body: JSON.stringify({
        poType: "REGULER",
        supplierId: supplier.id,
        warehouseId: mainWh.id,
        orderDate: todayStr,
        status: "SENT",
        items: [
          {
            productId: productSummary.id,
            packagingUnitId: defaultUnit.id,
            qtyOrdered: "4",
            estimatedUnitPrice: "1500.00",
          },
        ],
      }),
    },
  );
  assert(poRes.status === 201, `Create PO failed: ${JSON.stringify(poRes.body)}`);

  const draftInvRes = await api<{
    data: {
      id: string;
      status: string;
      items: { id: string }[];
    };
  }>("/api/purchasing", {
    method: "POST",
    body: JSON.stringify({
      supplierId: supplier.id,
      warehouseId: mainWh.id,
      invoiceCode: `SMK7-INV-${suffix}`,
      purchaseOrderId: poRes.body.data.id,
      status: "DRAFT",
      invoiceImagesSrc: [uploadJson.data.url],
      invoiceDate: todayStr,
      suppliedAt: todayStr,
      paymentMethod: "TUNAI",
      taxType: "NO_TAX",
      items: [
        {
          productId: productSummary.id,
          packagingUnitId: defaultUnit.id,
          qty: "4",
          baseValue: "1500.00",
          batchCode: `SMK7-B-${suffix}`,
          expireDate: "2028-12-31",
        },
      ],
    }),
  });
  assert(draftInvRes.status === 201 && draftInvRes.body.data.status === "DRAFT", "Draft invoice creation failed");
  assert(
    (await getProductStock(productSummary.id)) === startQty,
    "Draft purchase must NOT increase stock",
  );

  const postRes = await api<{ data: { id: string; status: string } }>(
    `/api/purchasing/${draftInvRes.body.data.id}/post`,
    { method: "POST" },
  );
  assert(postRes.status === 200 && postRes.body.data.status === "POSTED", "Posting draft invoice failed");
  assert(
    (await getProductStock(productSummary.id)) === startQty + 4,
    "Posted purchase must add 4 units to stock",
  );

  const poAfterRes = await api<{ data: { status: string } }>(
    `/api/purchasing/orders/${poRes.body.data.id}`,
  );
  assert(poAfterRes.body.data.status === "RECEIVED", "PO status must become RECEIVED");

  // 4. Retur Pembelian sebagian + guard 409
  const purchaseInvoiceItemId = draftInvRes.body.data.items[0].id;
  const pRetRes = await api<{ data: { id: string; code: string } }>(
    "/api/purchasing/returns",
    {
      method: "POST",
      body: JSON.stringify({
        purchaseInvoiceId: draftInvRes.body.data.id,
        returnDate: todayStr,
        settlementType: "CREDIT_NOTE",
        items: [{ purchaseInvoiceItemId, qty: "1", reason: "Kemasan penyok" }],
      }),
    },
  );
  assert(pRetRes.status === 201, `Purchase return failed: ${JSON.stringify(pRetRes.body)}`);
  assert(
    (await getProductStock(productSummary.id)) === startQty + 3,
    "Purchase return must decrease stock by 1",
  );

  const pRetOverRes = await api<{ error: { code: string } }>(
    "/api/purchasing/returns",
    {
      method: "POST",
      body: JSON.stringify({
        purchaseInvoiceId: draftInvRes.body.data.id,
        returnDate: todayStr,
        settlementType: "CREDIT_NOTE",
        items: [{ purchaseInvoiceItemId, qty: "4" }],
      }),
    },
  );
  assert(pRetOverRes.status === 409, "Over purchase return must reject 409");

  // 5. Held Cart F4 -> POS checkout (% disc + shipping) -> Sale Return + guard 409
  const heldCreateRes = await api<{ data: { id: string; code: string } }>(
    "/api/selling/held",
    {
      method: "POST",
      body: JSON.stringify({
        label: `Smoke Hold ${suffix}`,
        warehouseId: mainWh.id,
        payload: { cart: [], notes: "Smoke test" },
        grandTotalPreview: "5000.00",
        itemCount: 1,
      }),
    },
  );
  assert(heldCreateRes.status === 201, "Create held cart failed");
  const heldListRes = await api<{ data: { id: string }[] }>("/api/selling/held");
  assert(
    heldListRes.body.data.some((h) => h.id === heldCreateRes.body.data.id),
    "Held cart not found in GET",
  );
  const heldDelRes = await api<{ data: { deleted: boolean } }>(
    `/api/selling/held/${heldCreateRes.body.data.id}`,
    { method: "DELETE" },
  );
  assert(heldDelRes.status === 200, "Delete held cart failed");

  const saleRes = await api<{
    data: {
      id: string;
      sysInvoiceCode: string;
      priceShipping: string;
      items: { id: string }[];
    };
  }>("/api/selling", {
    method: "POST",
    body: JSON.stringify({
      warehouseId: mainWh.id,
      customerId: customer.id,
      discountType: "PERCENT",
      discountPercentage: "10",
      priceShipping: "5000.00",
      items: [
        {
          productId: productSummary.id,
          packagingUnitId: defaultUnit.id,
          qty: "2",
        },
      ],
      payments: [
        {
          channelId: "PETTYCASH",
          label: "Uang Tunai",
          amount: "50000.00",
        },
      ],
    }),
  });
  assert(saleRes.status === 201, `POS sale failed: ${JSON.stringify(saleRes.body)}`);
  assert(
    (await getProductStock(productSummary.id)) === startQty + 1,
    "POS sale must decrease stock by 2",
  );

  const saleItemId = saleRes.body.data.items[0].id;
  const sRetRes = await api<{ data: { id: string; code: string } }>(
    "/api/selling/returns",
    {
      method: "POST",
      body: JSON.stringify({
        saleInvoiceId: saleRes.body.data.id,
        returnDate: todayStr,
        settlementType: "CASH",
        items: [{ saleItemId, qty: "1", reason: "Berlebih" }],
      }),
    },
  );
  assert(sRetRes.status === 201, `Sale return failed: ${JSON.stringify(sRetRes.body)}`);
  assert(
    (await getProductStock(productSummary.id)) === startQty + 2,
    "Sale return must restore 1 unit to stock",
  );

  const sRetOverRes = await api<{ error: { code: string } }>(
    "/api/selling/returns",
    {
      method: "POST",
      body: JSON.stringify({
        saleInvoiceId: saleRes.body.data.id,
        returnDate: todayStr,
        settlementType: "CASH",
        items: [{ saleItemId, qty: "2" }],
      }),
    },
  );
  assert(sRetOverRes.status === 409, "Over sale return must reject 409");

  // 6. Penjualan Tertolak
  const lostCreateRes = await api<{ data: { id: string; estimatedPotentialValue: string } }>(
    "/api/selling/lost-sales",
    {
      method: "POST",
      body: JSON.stringify({
        productName: `Obat Uji Smoke ${suffix}`,
        packagingLabel: "Box",
        requestedQty: "2",
        estimatedUnitPrice: "12000.00",
        reason: "NOT_AVAILABLE",
      }),
    },
  );
  assert(
    lostCreateRes.status === 201 &&
      lostCreateRes.body.data.estimatedPotentialValue === "24000.00",
    "Lost sale calculation mismatch",
  );
  const lostGetRes = await api<{ data: { items: { id: string }[] } }>(
    "/api/selling/lost-sales",
  );
  assert(
    lostGetRes.body.data.items.some((i) => i.id === lostCreateRes.body.data.id),
    "Lost sale missing in GET",
  );

  // 7. Berkas Resep + Iter 2x + Redeem + Cancel restore
  const rxFileRes = await api<{
    data: {
      id: string;
      handlingStatus: string;
      items: { id: string; maxQty: string; redeemedQty: string }[];
    };
  }>("/api/prescription-files", {
    method: "POST",
    body: JSON.stringify({
      prescriptionDate: todayStr,
      iterRx: 2,
      customerId: customer.id,
      physicianId: physician.id,
      items: [
        {
          productId: productSummary.id,
          packagingUnitId: defaultUnit.id,
          qty: "5",
          text: "3 x 1",
        },
      ],
    }),
  });
  assert(rxFileRes.status === 201, `Create prescription file failed: ${JSON.stringify(rxFileRes.body)}`);
  const rxFileId = rxFileRes.body.data.id;
  const rxFileItemId = rxFileRes.body.data.items[0].id;
  assert(Number(rxFileRes.body.data.items[0].maxQty) === 10, "maxQty must be 5*2=10");

  const redeem1Res = await api<{ data: { id: string } }>(
    `/api/prescription-files/${rxFileId}/redeem`,
    {
      method: "POST",
      body: JSON.stringify({
        prescriptionDate: todayStr,
        items: [{ prescriptionFileItemId: rxFileItemId, qty: "5" }],
      }),
    },
  );
  assert(redeem1Res.status === 201, "Redeem phase 1 failed");

  const fileAfter1 = await api<{
    data: { handlingStatus: string; items: { redeemedQty: string }[] };
  }>(`/api/prescription-files/${rxFileId}`);
  assert(
    fileAfter1.body.data.handlingStatus === "PARTIALLY_REDEEMED" &&
      Number(fileAfter1.body.data.items[0].redeemedQty) === 5,
    "File must be PARTIALLY_REDEEMED with redeemedQty=5",
  );

  const cancelRxRes = await api<{ data: { handlingStatus: string } }>(
    `/api/prescriptions/${redeem1Res.body.data.id}/cancel`,
    { method: "POST" },
  );
  assert(cancelRxRes.status === 200, "Cancel redeemed rx failed");

  const fileAfterCancel = await api<{
    data: { handlingStatus: string; items: { redeemedQty: string }[] };
  }>(`/api/prescription-files/${rxFileId}`);
  assert(
    fileAfterCancel.body.data.handlingStatus === "NOT_YET_REDEEMED" &&
      Number(fileAfterCancel.body.data.items[0].redeemedQty) === 0,
    "Cancelling OPEN rx must restore PrescriptionFile redeemedQty to 0",
  );

  // Redeem lagi supaya siap dicek di browser
  const redeem2Res = await api<{ data: { id: string } }>(
    `/api/prescription-files/${rxFileId}/redeem`,
    {
      method: "POST",
      body: JSON.stringify({
        prescriptionDate: todayStr,
        items: [{ prescriptionFileItemId: rxFileItemId, qty: "5" }],
      }),
    },
  );
  assert(redeem2Res.status === 201, "Redeem after cancel failed");

  // Bersihkan file uji upload dari disk agar workspace rapi
  const uploadedDiskPath = path.join(
    process.cwd(),
    "storage",
    "uploads",
    "invoices",
    uploadJson.data.filename,
  );
  await unlink(uploadedDiskPath).catch(() => undefined);

  const finalQty = await getProductStock(productSummary.id);
  console.log(
    "SMOKE TEST TAHAP 7 PASS:",
    JSON.stringify({
      startQty,
      finalQty,
      poCode: poRes.body.data.poCode,
      purchaseReturnCode: pRetRes.body.data.code,
      saleCode: saleRes.body.data.sysInvoiceCode,
      saleReturnCode: sRetRes.body.data.code,
      rxFileId,
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
