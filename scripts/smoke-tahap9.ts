/**
 * Smoke test integrasi API Tahap 9 (Bundling, Diskon Produk, Voucher & Void)
 * Jalankan: BASE_URL=http://localhost:3001 npx tsx scripts/smoke-tahap9.ts
 */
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

async function main() {
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const nextMonthStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date(Date.now() + 20 * 24 * 60 * 60 * 1000));
  const suffix = Date.now().toString().slice(-6);

  // 0. Resolve warehouse, supplier, and open cashier session + replenish stok produk uji
  const [whRes, supRes, prodRes, sessionRes] = await Promise.all([
    api<{ data: { id: string; name: string; isDefault: boolean }[] }>(
      "/api/warehouses",
    ),
    api<{ data: { id: string; name: string }[] }>("/api/contacts?type=SUPPLIER"),
    api<{ data: { id: string; name: string }[] }>("/api/products"),
    api<{ data: { active: { session: { id: string } } | null } }>(
      "/api/cashier-sessions",
    ),
  ]);

  const mainWh =
    whRes.body.data.find((w) => w.isDefault) ?? whRes.body.data[0];
  assert(mainWh, "Default warehouse required");

  let supplierId = supRes.body.data[0]?.id;
  if (!supplierId) {
    const s = await api<{ data: { id: string } }>("/api/contacts", {
      method: "POST",
      body: JSON.stringify({
        type: "SUPPLIER",
        name: `PBF Promo ${suffix}`,
        phone: "08120000111",
        supplier: { pbfCode: `PBF${suffix}`, creditPaymentDueInDays: 30 },
      }),
    });
    assert(s.status === 201, "Create supplier failed");
    supplierId = s.body.data.id;
  }

  let openSessionId = sessionRes.body.data.active?.session.id;
  if (!openSessionId) {
    const cs = await api<{ data: { id: string } }>("/api/cashier-sessions", {
      method: "POST",
      body: JSON.stringify({ openingCash: "200000.00" }),
    });
    assert(cs.status === 201, "Open cashier session failed");
    openSessionId = cs.body.data.id;
  }

  const prod =
    prodRes.body.data.find((p) =>
      p.name.toLowerCase().includes("paracetamol"),
    ) ?? prodRes.body.data[0];
  assert(prod, "At least 1 product required");

  const prodDetail = await api<{
    data: { id: string; units: { id: string; isDefault: boolean }[] };
  }>(`/api/products/${prod.id}`);
  const unit =
    prodDetail.body.data.units.find((u) => u.isDefault) ??
    prodDetail.body.data.units[0];
  assert(unit, "Product packagingUnit required");

  // Tambah stok 20 unit agar FEFO terjamin
  const restockRes = await api<{ data: { id: string } }>("/api/purchasing", {
    method: "POST",
    body: JSON.stringify({
      supplierId,
      warehouseId: mainWh.id,
      invoiceCode: `SMK9-IN-${suffix}`,
      status: "POSTED",
      invoiceDate: todayStr,
      suppliedAt: todayStr,
      paymentMethod: "TUNAI",
      taxType: "NO_TAX",
      items: [
        {
          productId: prod.id,
          packagingUnitId: unit.id,
          qty: "20",
          baseValue: "4000.00",
          batchCode: `SMK9-B-${suffix}`,
          expireDate: "2028-12-31",
        },
      ],
    }),
  });
  assert(restockRes.status === 201, "Restock purchase for smoke9 failed");

  // 1. Uji ProductBundle (kuota 1 -> 201, ke-2 -> 409)
  const bundleCode = `PKT_SMK_${suffix}`;
  const bundleCreate = await api<{ data: { id: string; code: string } }>(
    "/api/promo/bundles",
    {
      method: "POST",
      body: JSON.stringify({
        code: bundleCode,
        name: `Paket Smoke ${suffix}`,
        bundlePrice: "15000.00",
        startsAt: todayStr,
        endsAt: nextMonthStr,
        quota: 1,
        isActive: true,
        items: [{ productId: prod.id, packagingUnitId: unit.id, qty: "2" }],
      }),
    },
  );
  assert(
    bundleCreate.status === 201,
    `Create bundle failed: ${JSON.stringify(bundleCreate.body)}`,
  );
  const bundleId = bundleCreate.body.data.id;

  const saleBundle1 = await api<{
    data: { id: string; grandTotal: string };
  }>("/api/selling", {
    method: "POST",
    body: JSON.stringify({
      warehouseId: mainWh.id,
      sessionId: openSessionId,
      items: [],
      bundles: [{ bundleId, qty: 1 }],
      payments: [
        { channelId: "PETTYCASH", label: "Uang Tunai", amount: "15000.00" },
      ],
    }),
  });
  assert(
    saleBundle1.status === 201 && saleBundle1.body.data.grandTotal === "15000.00",
    `Bundle sale 1 failed: ${JSON.stringify(saleBundle1.body)}`,
  );

  const saleBundle2 = await api<{ error: { code: string } }>("/api/selling", {
    method: "POST",
    body: JSON.stringify({
      warehouseId: mainWh.id,
      sessionId: openSessionId,
      items: [],
      bundles: [{ bundleId, qty: 1 }],
      payments: [
        { channelId: "PETTYCASH", label: "Uang Tunai", amount: "15000.00" },
      ],
    }),
  });
  assert(
    saleBundle2.status === 409,
    `Bundle sale 2 expected 409 quota exceeded, got ${saleBundle2.status}`,
  );

  await api(`/api/promo/bundles/${bundleId}`, {
    method: "PATCH",
    body: JSON.stringify({ isActive: false }),
  });

  // 2. Uji ProductPromoDiscount (auto-discount + void mengembalikan usedCount)
  const promoCode = `PRM_SMK_${suffix}`;
  const promoCreate = await api<{ data: { id: string; usedCount: number } }>(
    "/api/promo/discounts",
    {
      method: "POST",
      body: JSON.stringify({
        code: promoCode,
        name: `Promo Uji ${suffix}`,
        productId: prod.id,
        packagingUnitId: unit.id,
        discountType: "PERCENT",
        discountValue: "20.00",
        minQty: "2",
        startsAt: todayStr,
        endsAt: nextMonthStr,
        quota: 2,
        isActive: true,
      }),
    },
  );
  assert(
    promoCreate.status === 201,
    `Create promo failed: ${JSON.stringify(promoCreate.body)}`,
  );
  const promoId = promoCreate.body.data.id;

  const salePromo = await api<{
    data: {
      id: string;
      grandTotal: string;
      items: { subtotalDiscount: string; subtotal: string }[];
    };
  }>("/api/selling", {
    method: "POST",
    body: JSON.stringify({
      warehouseId: mainWh.id,
      sessionId: openSessionId,
      items: [{ productId: prod.id, packagingUnitId: unit.id, qty: "2" }],
      payments: [
        { channelId: "PETTYCASH", label: "Uang Tunai", amount: "500000.00" },
      ],
    }),
  });
  assert(
    salePromo.status === 201 &&
      Number(salePromo.body.data.items[0]?.subtotalDiscount ?? "0") > 0,
    `Auto product promo sale failed: ${JSON.stringify(salePromo.body)}`,
  );

  const promoAfterSale = await api<{
    data: { id: string; usedCount: number }[];
  }>("/api/promo/discounts");
  assert(
    promoAfterSale.body.data.find((p) => p.id === promoId)?.usedCount === 1,
    "Promo usedCount did not increment to 1",
  );

  const voidPromoRes = await api(`/api/selling/${salePromo.body.data.id}/void`, {
    method: "POST",
    body: JSON.stringify({ voidedNotes: "Batal uji promo smoke test 9" }),
  });
  assert(voidPromoRes.status === 200, "Void promo sale failed");

  const promoAfterVoid = await api<{
    data: { id: string; usedCount: number }[];
  }>("/api/promo/discounts");
  assert(
    promoAfterVoid.body.data.find((p) => p.id === promoId)?.usedCount === 0,
    "Promo usedCount did not restore to 0 after void",
  );

  await api(`/api/promo/discounts/${promoId}`, {
    method: "PATCH",
    body: JSON.stringify({ isActive: false }),
  });

  // 3. Uji Voucher (validate -> checkout -> 409 quota exceeded -> void restores usedCount)
  const voucherCode = `VCR_SMK_${suffix}`;
  const voucherCreate = await api<{ data: { id: string; code: string } }>(
    "/api/promo/vouchers",
    {
      method: "POST",
      body: JSON.stringify({
        code: voucherCode,
        name: `Voucher Uji ${suffix}`,
        discountType: "PERCENT",
        discountValue: "10.00",
        maxDiscountValue: "5000.00",
        minPurchaseAmount: "1000.00",
        requireCustomer: false,
        startsAt: todayStr,
        endsAt: nextMonthStr,
        quota: 1,
        isActive: true,
      }),
    },
  );
  assert(
    voucherCreate.status === 201,
    `Create voucher failed: ${JSON.stringify(voucherCreate.body)}`,
  );
  const voucherId = voucherCreate.body.data.id;

  const voucherValRes = await api<{
    data: { code: string; discountAmount: string };
  }>("/api/promo/vouchers/validate", {
    method: "POST",
    body: JSON.stringify({ code: voucherCode, subtotal: "30000.00" }),
  });
  assert(
    voucherValRes.status === 200 &&
      voucherValRes.body.data.discountAmount === "3000.00",
    `Validate voucher failed: ${JSON.stringify(voucherValRes.body)}`,
  );

  const saleVoucher1 = await api<{
    data: { id: string; voucherCode: string | null; voucherDiscount: string };
  }>("/api/selling", {
    method: "POST",
    body: JSON.stringify({
      warehouseId: mainWh.id,
      sessionId: openSessionId,
      voucherCode,
      items: [{ productId: prod.id, packagingUnitId: unit.id, qty: "1" }],
      payments: [
        { channelId: "PETTYCASH", label: "Uang Tunai", amount: "500000.00" },
      ],
    }),
  });
  assert(
    saleVoucher1.status === 201 &&
      saleVoucher1.body.data.voucherCode === voucherCode &&
      Number(saleVoucher1.body.data.voucherDiscount) > 0,
    `Voucher checkout failed: ${JSON.stringify(saleVoucher1.body)}`,
  );

  const saleVoucher2 = await api<{ error: { code: string } }>("/api/selling", {
    method: "POST",
    body: JSON.stringify({
      warehouseId: mainWh.id,
      sessionId: openSessionId,
      voucherCode,
      items: [{ productId: prod.id, packagingUnitId: unit.id, qty: "1" }],
      payments: [
        { channelId: "PETTYCASH", label: "Uang Tunai", amount: "500000.00" },
      ],
    }),
  });
  assert(
    saleVoucher2.status === 409,
    `Voucher sale 2 expected 409 quota exceeded, got ${saleVoucher2.status}`,
  );

  const voidVoucherRes = await api(
    `/api/selling/${saleVoucher1.body.data.id}/void`,
    {
      method: "POST",
      body: JSON.stringify({ voidedNotes: "Batal uji voucher smoke test 9" }),
    },
  );
  assert(voidVoucherRes.status === 200, "Void voucher sale failed");

  const voucherAfterVoid = await api<{
    data: { id: string; usedCount: number }[];
  }>("/api/promo/vouchers");
  assert(
    voucherAfterVoid.body.data.find((v) => v.id === voucherId)?.usedCount === 0,
    "Voucher usedCount did not restore to 0 after void",
  );

  await api(`/api/promo/vouchers/${voucherId}`, {
    method: "PATCH",
    body: JSON.stringify({ isActive: false }),
  });

  console.log("✅ SMOKE TEST TAHAP 9 PASSED:", {
    bundleCode,
    promoCode,
    voucherCode,
    bundleSaleId: saleBundle1.body.data.id,
    promoVoidedId: salePromo.body.data.id,
    voucherVoidedId: saleVoucher1.body.data.id,
  });
}

main().catch((err) => {
  console.error("❌ SMOKE TEST TAHAP 9 FAILED:", err);
  process.exit(1);
});
