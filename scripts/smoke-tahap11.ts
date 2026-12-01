/**
 * Smoke test integrasi API Tahap 11 (Auth/RBAC, Multi-Tenant Isolation, Subscription Read-Only, Void Bundle & Cash/QRIS)
 * Jalankan: BASE_URL=http://localhost:3001 npx tsx scripts/smoke-tahap11.ts
 */
const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
export {};

async function api<T>(
  reqPath: string,
  cookie?: string,
  init?: RequestInit,
): Promise<{ status: number; body: T; setCookie?: string; headers: Headers }> {
  const res = await fetch(`${BASE_URL}${reqPath}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const text = await res.text();
  let body = {} as T;
  if (text) {
    try {
      body = JSON.parse(text) as T;
    } catch {
      body = text as unknown as T;
    }
  }
  const rawSetCookie = res.headers.get("set-cookie");
  const match = rawSetCookie?.match(/apotek_session=([^;]+)/);
  return {
    status: res.status,
    body,
    setCookie: match ? `apotek_session=${match[1]}` : undefined,
    headers: res.headers,
  };
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function loginAs(email: string, password: string): Promise<string> {
  const res = await api<{ data: { user: { email: string; role: string } } }>(
    "/api/auth/login",
    undefined,
    {
      method: "POST",
      body: JSON.stringify({ email, password }),
    },
  );
  assert(
    res.status === 200 && res.setCookie,
    `Login failed for ${email}: status=${res.status}, body=${JSON.stringify(res.body)}`,
  );
  return res.setCookie;
}

async function main() {
  const suffix = Date.now().toString().slice(-6);

  // 1. Request tanpa cookie wajib 401
  const unauthRes = await api<{ error: { code: string } }>("/api/products");
  assert(
    unauthRes.status === 401,
    `Expected 401 without session cookie, got ${unauthRes.status}`,
  );

  // 2. Kasir bisa /api/auth/me (KASIR) tetapi dilarang /api/settings/users & /api/admin/tenants (403)
  const kasirCookie = await loginAs("kasir@apotek.local", "Apotek123!");
  const kasirMe = await api<{ data: { user: { role: string } } }>(
    "/api/auth/me",
    kasirCookie,
  );
  assert(
    kasirMe.status === 200 && kasirMe.body.data.user.role === "KASIR",
    "Kasir /api/auth/me failed",
  );
  const kasirUsers = await api("/api/settings/users", kasirCookie);
  assert(kasirUsers.status === 403, `Kasir expected 403 on users, got ${kasirUsers.status}`);
  const kasirTenants = await api("/api/admin/tenants", kasirCookie);
  assert(
    kasirTenants.status === 403,
    `Kasir expected 403 on tenants, got ${kasirTenants.status}`,
  );

  // 3. Admin/Owner login -> buat tenant baru -> verifikasi isolasi data + SUSPENDED 402 Read-Only
  const adminCookie = await loginAs("admin@apotek.local", "Apotek123!");
  const usersList = await api<{ data: { users: { email: string }[] } }>(
    "/api/settings/users",
    adminCookie,
  );
  assert(
    usersList.status === 200 && usersList.body.data.users.length >= 3,
    "Owner list users failed",
  );

  const tenantCode = `APT-SMK-${suffix}`;
  const ownerEmail = `owner.${suffix}@apotek.local`;
  const tenantCreate = await api<{ data: { id: string; code: string } }>(
    "/api/admin/tenants",
    adminCookie,
    {
      method: "POST",
      body: JSON.stringify({
        code: tenantCode,
        name: `Apotek Smoke ${suffix}`,
        planCode: "STARTER",
        subscriptionStatus: "TRIAL",
        maxUsers: 5,
        ownerEmail,
        ownerName: `Owner ${suffix}`,
        ownerPassword: "Password123!",
      }),
    },
  );
  assert(
    tenantCreate.status === 201 && tenantCreate.body.data.code === tenantCode,
    `Create tenant failed: ${JSON.stringify(tenantCreate.body)}`,
  );
  const newTenantId = tenantCreate.body.data.id;

  const newOwnerCookie = await loginAs(ownerEmail, "Password123!");
  const newOwnerProducts = await api<{ data: unknown[] }>(
    "/api/products",
    newOwnerCookie,
  );
  assert(
    newOwnerProducts.status === 200 && newOwnerProducts.body.data.length === 0,
    `Tenant isolation failed: new tenant should have 0 products, got ${newOwnerProducts.body.data?.length}`,
  );

  // Tangguhkan tenant -> mutasi 402, GET tetap 200
  const suspendRes = await api<{ data: { subscriptionStatus: string } }>(
    `/api/admin/tenants/${newTenantId}`,
    adminCookie,
    {
      method: "PATCH",
      body: JSON.stringify({ subscriptionStatus: "SUSPENDED" }),
    },
  );
  assert(
    suspendRes.status === 200 &&
      suspendRes.body.data.subscriptionStatus === "SUSPENDED",
    "Suspend tenant failed",
  );

  const readWhileSuspended = await api("/api/products", newOwnerCookie);
  assert(
    readWhileSuspended.status === 200,
    `Expected GET 200 in Read-Only mode, got ${readWhileSuspended.status}`,
  );
  const writeWhileSuspended = await api("/api/settings/users", newOwnerCookie, {
    method: "POST",
    body: JSON.stringify({
      email: `blocked.${suffix}@apotek.local`,
      fullName: "Blocked User",
      password: "Password123!",
      role: "KASIR",
    }),
  });
  assert(
    writeWhileSuspended.status === 402,
    `Expected 402 PAYMENT_REQUIRED when suspended, got ${writeWhileSuspended.status}`,
  );

  // 4. Uji void bundling mengembalikan ProductBundle.usedCount & pembayaran QRIS dengan qrisRef + export buku-kas
  const [whRes, prodRes, sessRes] = await Promise.all([
    api<{ data: { id: string; isDefault: boolean }[] }>(
      "/api/warehouses",
      adminCookie,
    ),
    api<{ data: { id: string; name: string }[] }>("/api/products", adminCookie),
    api<{ data: { active: { session: { id: string } } | null } }>(
      "/api/cashier-sessions",
      adminCookie,
    ),
  ]);
  const mainWh = whRes.body.data.find((w) => w.isDefault) ?? whRes.body.data[0]!;
  const prod =
    prodRes.body.data.find((p) =>
      p.name.toLowerCase().includes("paracetamol"),
    ) ?? prodRes.body.data[0]!;
  const prodDetail = await api<{
    data: { units: { id: string; isDefault: boolean }[] };
  }>(`/api/products/${prod.id}`, adminCookie);
  const unit =
    prodDetail.body.data.units.find((u) => u.isDefault) ??
    prodDetail.body.data.units[0]!;
  let sessionId = sessRes.body.data.active?.session.id;
  if (!sessionId) {
    const cs = await api<{ data: { id: string } }>(
      "/api/cashier-sessions",
      adminCookie,
      { method: "POST", body: JSON.stringify({ openingCash: "200000.00" }) },
    );
    assert(cs.status === 201, "Open cashier session failed");
    sessionId = cs.body.data.id;
  }

  const bundleRes = await api<{ data: { id: string } }>(
    "/api/promo/bundles",
    adminCookie,
    {
      method: "POST",
      body: JSON.stringify({
        code: `BND_VOID_${suffix}`,
        name: `Bundle Void Test ${suffix}`,
        bundlePrice: "10000.00",
        quota: 2,
        isActive: true,
        items: [{ productId: prod.id, packagingUnitId: unit.id, qty: "1" }],
      }),
    },
  );
  assert(bundleRes.status === 201, "Create bundle failed");
  const bundleId = bundleRes.body.data.id;

  const qrisRef = `QRIS-SMK11-${suffix}`;
  const saleRes = await api<{
    data: { id: string; payments: { qrisRef: string | null }[] };
  }>("/api/selling", adminCookie, {
    method: "POST",
    body: JSON.stringify({
      warehouseId: mainWh.id,
      sessionId,
      items: [],
      bundles: [{ bundleId, qty: 1 }],
      payments: [
        {
          channelId: "QRIS",
          label: "QRIS",
          amount: "10000.00",
          qrisRef,
        },
      ],
    }),
  });
  assert(
    saleRes.status === 201 &&
      saleRes.body.data.payments.some((p) => p.qrisRef === qrisRef),
    `Bundle + QRIS sale failed: ${JSON.stringify(saleRes.body)}`,
  );

  const voidRes = await api(
    `/api/selling/${saleRes.body.data.id}/void`,
    adminCookie,
    {
      method: "POST",
      body: JSON.stringify({ voidedNotes: "Uji pemulihan kuota bundle Tahap 11" }),
    },
  );
  assert(voidRes.status === 200, "Void bundle sale failed");

  const bundlesAfterVoid = await api<{
    data: { id: string; usedCount: number }[];
  }>("/api/promo/bundles", adminCookie);
  const restoredBundle = bundlesAfterVoid.body.data.find((b) => b.id === bundleId);
  assert(
    restoredBundle?.usedCount === 0,
    `Bundle usedCount expected 0 after void, got ${restoredBundle?.usedCount}`,
  );

  await api(`/api/promo/bundles/${bundleId}`, adminCookie, {
    method: "PATCH",
    body: JSON.stringify({ isActive: false }),
  });

  // Export buku-kas QRIS CSV
  const expQris = await api<string>(
    "/api/reports/export?type=buku-kas&accountType=EWALLET&format=csv",
    adminCookie,
  );
  assert(
    expQris.status === 200 &&
      (expQris.headers.get("content-type") ?? "").includes("text/csv") &&
      String(expQris.body).includes("Dompet QRIS"),
    "Export buku-kas EWALLET CSV failed",
  );

  console.log("✅ SMOKE TEST TAHAP 11 PASSED:", {
    unauthenticatedStatus: unauthRes.status,
    kasirForbiddenChecks: "403 OK",
    createdTenantCode: tenantCode,
    suspendedWriteStatus: writeWhileSuspended.status,
    bundleVoidUsedCount: restoredBundle?.usedCount,
    qrisRefSaved: qrisRef,
  });
}

main().catch((err) => {
  console.error("❌ SMOKE TEST TAHAP 11 FAILED:", err);
  process.exit(1);
});
