export {};

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3001";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function login(email: string, password: string): Promise<string> {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json();
  assert(res.status === 200, `Login ${email} harus 200, dapat ${res.status}: ${JSON.stringify(body)}`);
  const setCookie = res.headers.get("set-cookie");
  assert(setCookie && setCookie.includes("apotek_session="), `Cookie apotek_session tidak ditemukan untuk ${email}`);
  const match = setCookie.match(/apotek_session=([^;]+)/);
  assert(match, `Gagal parsing apotek_session cookie untuk ${email}`);
  return `apotek_session=${match[1]}`;
}

async function main() {
  console.log(`[smoke-tahap12] Target: ${BASE_URL}`);

  // 1. GET /api/health tanpa cookie -> 200
  const healthRes = await fetch(`${BASE_URL}/api/health`);
  const healthJson = (await healthRes.json()) as {
    status: string;
    db: string;
    uptimeSec: number;
    timestamp: string;
  };
  assert(healthRes.status === 200, `GET /api/health harus 200, dapat ${healthRes.status}`);
  assert(healthJson.status === "ok", `Health status harus 'ok', dapat ${healthJson.status}`);
  assert(healthJson.db === "connected", `Health db harus 'connected', dapat ${healthJson.db}`);
  console.log("✓ GET /api/health -> 200 ok (db connected)");

  // 2. Login admin -> cek AUTH_LOGIN masuk AuditLog
  const adminCookie = await login("admin@apotek.local", "Apotek123!");
  const logsAfterLoginRes = await fetch(
    `${BASE_URL}/api/audit-logs?action=AUTH_LOGIN&limit=10`,
    { headers: { Cookie: adminCookie } },
  );
  assert(logsAfterLoginRes.status === 200, `GET /api/audit-logs harus 200, dapat ${logsAfterLoginRes.status}`);
  const logsAfterLogin = (await logsAfterLoginRes.json()) as {
    data: {
      items: Array<{ action: string; userEmail: string | null }>;
      summary: { totalLogs: number; criticalCount: number; loginCount: number };
    };
  };
  assert(
    logsAfterLogin.data.items.some(
      (i) => i.action === "AUTH_LOGIN" && i.userEmail === "admin@apotek.local",
    ),
    "Log AUTH_LOGIN untuk admin@apotek.local harus tercatat di AuditLog",
  );
  console.log("✓ Login admin + AUTH_LOGIN tercatat di GET /api/audit-logs");

  // 3. Login kasir -> GET /api/audit-logs harus 403
  const kasirCookie = await login("kasir@apotek.local", "Apotek123!");
  const kasirLogsRes = await fetch(`${BASE_URL}/api/audit-logs`, {
    headers: { Cookie: kasirCookie },
  });
  assert(kasirLogsRes.status === 403, `KASIR mengakses GET /api/audit-logs harus 403, dapat ${kasirLogsRes.status}`);
  console.log("✓ RBAC: KASIR mengakses GET /api/audit-logs ditolak 403");

  // 4. Bulk update harga 1 produk +500 lalu kembalikan ke harga semula -> PRICING_BULK_UPDATE tercatat
  const pricingRes = await fetch(`${BASE_URL}/api/analytics/pricing?minMarginPercent=15`, {
    headers: { Cookie: adminCookie },
  });
  assert(pricingRes.status === 200, `GET /api/analytics/pricing harus 200, dapat ${pricingRes.status}`);
  const pricingJson = (await pricingRes.json()) as {
    data: {
      rows: Array<{
        productId: string;
        defaultUnitId: string;
        currentSellPrice: string;
      }>;
    };
  };
  const sampleRow = pricingJson.data.rows.find(
    (r) => r.productId && r.defaultUnitId && Number(r.currentSellPrice) > 0,
  );
  assert(sampleRow, "Minimal 1 produk dengan defaultUnitId & currentSellPrice > 0 harus tersedia");

  const origPrice = Number(sampleRow.currentSellPrice);
  const bumpedPrice = (origPrice + 500).toFixed(2);
  const restorePrice = origPrice.toFixed(2);

  const bumpRes = await fetch(`${BASE_URL}/api/analytics/pricing/bulk-update`, {
    method: "POST",
    headers: {
      Cookie: adminCookie,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      items: [
        {
          productId: sampleRow.productId,
          packagingUnitId: sampleRow.defaultUnitId,
          newSellingPrice: bumpedPrice,
        },
      ],
    }),
  });
  assert(bumpRes.status === 200, `Bulk update (+500) harus 200, dapat ${bumpRes.status}`);

  // Kembalikan harga semula agar database tetap bersih
  const restoreRes = await fetch(`${BASE_URL}/api/analytics/pricing/bulk-update`, {
    method: "POST",
    headers: {
      Cookie: adminCookie,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      items: [
        {
          productId: sampleRow.productId,
          packagingUnitId: sampleRow.defaultUnitId,
          newSellingPrice: restorePrice,
        },
      ],
    }),
  });
  assert(restoreRes.status === 200, `Bulk update (restore) harus 200, dapat ${restoreRes.status}`);

  const bulkLogsRes = await fetch(
    `${BASE_URL}/api/audit-logs?action=PRICING_BULK_UPDATE&limit=10`,
    { headers: { Cookie: adminCookie } },
  );
  assert(bulkLogsRes.status === 200, `GET /api/audit-logs?action=PRICING_BULK_UPDATE harus 200`);
  const bulkLogsJson = (await bulkLogsRes.json()) as {
    data: { items: Array<{ action: string; userEmail: string | null }> };
  };
  assert(
    bulkLogsJson.data.items.some((i) => i.action === "PRICING_BULK_UPDATE"),
    "Log PRICING_BULK_UPDATE harus tercatat di AuditLog",
  );
  console.log("✓ Bulk update harga & restore sukses + PRICING_BULK_UPDATE tercatat");

  // 5. Export audit log CSV
  const exportRes = await fetch(
    `${BASE_URL}/api/reports/export?type=audit-log&format=csv`,
    { headers: { Cookie: adminCookie } },
  );
  assert(exportRes.status === 200, `Export CSV audit-log harus 200, dapat ${exportRes.status}`);
  const ct = exportRes.headers.get("content-type") ?? "";
  assert(ct.includes("text/csv"), `Content-Type export CSV harus text/csv, dapat ${ct}`);
  const csvText = await exportRes.text();
  assert(csvText.includes("Waktu") && csvText.includes("Aksi"), "Header CSV audit-log tidak sesuai");
  console.log("✓ GET /api/reports/export?type=audit-log&format=csv -> 200 text/csv");

  console.log("[smoke-tahap12] ALL CHECKS PASSED!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
