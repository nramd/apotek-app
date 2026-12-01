/**
 * Smoke test integrasi API Tahap 5 terhadap server Next.js + PostgreSQL lokal.
 * Jalankan: BASE_URL=http://localhost:3001 npx tsx scripts/smoke-tahap5.ts
 */
const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
export {};

async function api<T>(
  path: string,
  init?: RequestInit,
): Promise<{ status: number; body: T }> {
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
  // 1. Profil & Konfigurasi Apotek (GET -> PUT -> restore)
  const getProf = await api<{
    data: {
      apotekName: string;
      siaNumber: string | null;
      enablePkp: boolean;
      saleCodePrefix: string;
    };
  }>("/api/settings/profile");
  assert(getProf.status === 200, `GET profile failed: ${getProf.status}`);
  const origName = getProf.body.data.apotekName;
  const origSia = getProf.body.data.siaNumber;

  const putProf = await api<{
    data: { apotekName: string; siaNumber: string | null };
  }>("/api/settings/profile", {
    method: "PUT",
    body: JSON.stringify({
      apotekName: "Apotek Utama Smoke",
      siaNumber: "SIA-SMOKE-99",
    }),
  });
  assert(
    putProf.status === 200 &&
      putProf.body.data.apotekName === "Apotek Utama Smoke" &&
      putProf.body.data.siaNumber === "SIA-SMOKE-99",
    "PUT profile update mismatch",
  );

  // Restore original profile
  await api("/api/settings/profile", {
    method: "PUT",
    body: JSON.stringify({
      apotekName: origName,
      siaNumber: origSia ?? "",
    }),
  });

  // 2. Kategori CRUD
  const createCat = await api<{ data: { id: string; name: string } }>(
    "/api/categories",
    { method: "POST", body: JSON.stringify({ name: "Smoke Kategori" }) },
  );
  assert(createCat.status === 201, `Create category failed: ${createCat.status}`);
  const catId = createCat.body.data.id;

  const patchCat = await api<{ data: { name: string } }>(
    `/api/categories/${catId}`,
    { method: "PATCH", body: JSON.stringify({ name: "Smoke Kategori Edit" }) },
  );
  assert(
    patchCat.status === 200 && patchCat.body.data.name === "Smoke Kategori Edit",
    "Patch category failed",
  );

  const delCat = await api(`/api/categories/${catId}`, { method: "DELETE" });
  assert(delCat.status === 200, `Delete category failed: ${delCat.status}`);

  // 3. Satuan (UnitCatalog) CRUD
  const createUnit = await api<{ data: { id: string; code: string; label: string } }>(
    "/api/units",
    { method: "POST", body: JSON.stringify({ label: "Ampul Smoke", isActive: true }) },
  );
  assert(createUnit.status === 201, `Create unit failed: ${createUnit.status}`);
  const unitId = createUnit.body.data.id;

  const patchUnit = await api<{ data: { label: string } }>(
    `/api/units/${unitId}`,
    { method: "PATCH", body: JSON.stringify({ label: "Ampul Smoke 2", isActive: true }) },
  );
  assert(patchUnit.status === 200 && patchUnit.body.data.label === "Ampul Smoke 2", "Patch unit failed");

  const delUnit = await api(`/api/units/${unitId}`, { method: "DELETE" });
  assert(delUnit.status === 200, "Delete unit failed");

  // 4. Gudang & Rak CRUD
  const createWh = await api<{ data: { id: string; name: string } }>(
    "/api/warehouses",
    {
      method: "POST",
      body: JSON.stringify({
        code: "GDG-SMK",
        name: "Gudang Smoke",
        isDefault: false,
        isActive: true,
      }),
    },
  );
  assert(createWh.status === 201, `Create warehouse failed: ${createWh.status}`);
  const whId = createWh.body.data.id;

  const createRack = await api<{ data: { id: string; warehouseId: string } }>(
    "/api/racks",
    {
      method: "POST",
      body: JSON.stringify({
        warehouseId: whId,
        name: "Rak Smoke",
      }),
    },
  );
  assert(createRack.status === 201, `Create rack failed: ${createRack.status}`);
  const rackId = createRack.body.data.id;

  // Delete warehouse while rack exists must fail with 409
  const delWhBlocked = await api<{ error: { code: string } }>(
    `/api/warehouses/${whId}`,
    { method: "DELETE" },
  );
  assert(
    delWhBlocked.status === 409 && delWhBlocked.body.error.code === "WAREHOUSE_IN_USE",
    "Expected 409 WAREHOUSE_IN_USE",
  );

  // Delete rack then warehouse cleanly
  const delRack = await api(`/api/racks/${rackId}`, { method: "DELETE" });
  assert(delRack.status === 200, "Delete rack failed");
  const delWh = await api(`/api/warehouses/${whId}`, { method: "DELETE" });
  assert(delWh.status === 200, "Delete warehouse failed");

  // 5. Kategori Pelanggan CRUD
  const createCustCat = await api<{ data: { id: string; code: string } }>(
    "/api/customer-categories",
    {
      method: "POST",
      body: JSON.stringify({
        code: "SMK1",
        name: "Smoke Member",
        defaultDiscountPercent: "7.50",
        isActive: true,
      }),
    },
  );
  assert(createCustCat.status === 201, `Create customer category failed: ${createCustCat.status}`);
  const custCatId = createCustCat.body.data.id;

  const delCustCat = await api(`/api/customer-categories/${custCatId}`, {
    method: "DELETE",
  });
  assert(delCustCat.status === 200, "Delete customer category failed");

  // 6. Pajak CRUD (soft delete)
  const createTax = await api<{ data: { id: string; code: string } }>(
    "/api/taxes",
    {
      method: "POST",
      body: JSON.stringify({
        code: "ppnsmk",
        label: "PPN Smoke 12%",
        percentage: "12.00",
        isActive: true,
      }),
    },
  );
  assert(createTax.status === 201, `Create tax failed: ${createTax.status}`);
  const taxId = createTax.body.data.id;
  const delTax = await api(`/api/taxes/${taxId}`, { method: "DELETE" });
  assert(delTax.status === 200, "Soft delete tax failed");

  // 7. Sesi Kasir: cek sesi aktif -> jika aktif tutup dulu -> coba buka 2x (409) -> pastikan sesi aktif tersedia
  const sessRes = await api<{
    data: {
      active: { session: { id: string; code: string }; expectedDrawerCash: string } | null;
    };
  }>("/api/cashier-sessions");
  assert(sessRes.status === 200, "GET cashier-sessions failed");

  if (sessRes.body.data.active) {
    const activeId = sessRes.body.data.active.session.id;
    const expected = sessRes.body.data.active.expectedDrawerCash;
    const closeRes = await api(`/api/cashier-sessions/${activeId}/close`, {
      method: "POST",
      body: JSON.stringify({
        closingCashActual: expected,
        notes: "Tutup sesi oleh smoke-tahap5",
      }),
    });
    assert(closeRes.status === 200, `Close session failed: ${closeRes.status}`);
  }

  const openRes = await api<{ data: { id: string; code: string } }>(
    "/api/cashier-sessions",
    {
      method: "POST",
      body: JSON.stringify({
        openingCash: "200000.00",
        notes: "Sesi aktif setelah smoke-tahap5",
      }),
    },
  );
  assert(openRes.status === 201, `Open session failed: ${openRes.status}`);

  // Opening a second session while one is open must fail with 409
  const openDupRes = await api<{ error: { code: string } }>(
    "/api/cashier-sessions",
    {
      method: "POST",
      body: JSON.stringify({ openingCash: "100000.00" }),
    },
  );
  assert(
    openDupRes.status === 409 &&
      openDupRes.body.error.code === "SESSION_ALREADY_OPEN",
    "Expected 409 SESSION_ALREADY_OPEN",
  );

  console.log(
    "SMOKE TEST TAHAP 5 PASS:",
    JSON.stringify({
      activeSessionCode: openRes.body.data.code,
      verified: [
        "settings/profile",
        "categories",
        "units",
        "warehouses",
        "racks",
        "customer-categories",
        "taxes",
        "cashier-sessions close/open",
      ],
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
