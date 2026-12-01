export {};

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3001";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function login(
  email: string,
  password: string,
  extraHeaders?: Record<string, string>,
): Promise<string> {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...extraHeaders,
    },
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json();
  assert(
    res.status === 200,
    `Login ${email} harus 200, dapat ${res.status}: ${JSON.stringify(body)}`,
  );
  const setCookie = res.headers.get("set-cookie");
  assert(
    setCookie && setCookie.includes("apotek_session="),
    `Cookie apotek_session tidak ditemukan untuk ${email}`,
  );
  const match = setCookie.match(/apotek_session=([^;]+)/);
  assert(match, `Gagal parsing cookie untuk ${email}`);
  return `apotek_session=${match[1]}`;
}

async function main() {
  console.log(`[smoke-tahap13] Target: ${BASE_URL}`);

  // 1. Login sebagai KASIR & uji RBAC endpoint
  const kasirCookie = await login("kasir@apotek.local", "Apotek123!");

  const forbiddenForKasir: Array<{
    method: string;
    path: string;
    body?: unknown;
  }> = [
    { method: "PUT", path: "/api/settings/profile", body: { name: "Bypass" } },
    {
      method: "PUT",
      path: "/api/settings/payment-methods",
      body: { items: [] },
    },
    { method: "POST", path: "/api/products", body: {} },
    { method: "POST", path: "/api/purchasing", body: {} },
    { method: "GET", path: "/api/finance/accounts" },
    { method: "GET", path: "/api/reports/profit-loss" },
    { method: "GET", path: "/api/analytics/pareto" },
  ];

  for (const tc of forbiddenForKasir) {
    const res = await fetch(`${BASE_URL}${tc.path}`, {
      method: tc.method,
      headers: {
        Cookie: kasirCookie,
        ...(tc.body !== undefined
          ? { "Content-Type": "application/json" }
          : {}),
      },
      ...(tc.body !== undefined ? { body: JSON.stringify(tc.body) } : {}),
    });
    assert(
      res.status === 403,
      `KASIR ${tc.method} ${tc.path} harus 403, dapat ${res.status}`,
    );
  }
  console.log("✓ RBAC KASIR ditolak 403 di semua endpoint sensitif");

  for (const allowedPath of [
    "/api/products",
    "/api/settings/payment-methods",
  ]) {
    const res = await fetch(`${BASE_URL}${allowedPath}`, {
      headers: { Cookie: kasirCookie },
    });
    assert(
      res.status === 200,
      `KASIR GET ${allowedPath} harus tetap 200, dapat ${res.status}`,
    );
  }
  console.log("✓ Endpoint POS GET /api/products & /api/settings/payment-methods tetap 200 untuk KASIR");

  // 2. Uji proteksi lintas-tenant di POST /api/settings/users (bila ada user di tenant lain)
  const adminCookie = await login("admin@apotek.local", "Apotek123!");
  const [usersRes, tenantsRes] = await Promise.all([
    fetch(`${BASE_URL}/api/settings/users`, {
      headers: { Cookie: adminCookie },
    }),
    fetch(`${BASE_URL}/api/admin/tenants`, {
      headers: { Cookie: adminCookie },
    }),
  ]);
  assert(usersRes.status === 200 && tenantsRes.status === 200, "Admin gagal baca users/tenants");
  const usersJson = (await usersRes.json()) as {
    data: { users: Array<{ email: string }> };
  };
  const tenantsJson = (await tenantsRes.json()) as {
    data: Array<{ ownerEmail: string | null }>;
  };
  const currentTenantEmails = new Set(
    usersJson.data.users.map((u) => u.email.toLowerCase()),
  );
  const crossTenantEmail = tenantsJson.data
    .map((t) => t.ownerEmail?.toLowerCase() ?? "")
    .find((em) => em && !currentTenantEmails.has(em));

  if (crossTenantEmail) {
    const crossRes = await fetch(`${BASE_URL}/api/settings/users`, {
      method: "POST",
      headers: {
        Cookie: adminCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: crossTenantEmail,
        fullName: "Percobaan Hijack",
        password: "PasswordBaru123",
        role: "KASIR",
      }),
    });
    const crossBody = (await crossRes.json()) as { error?: { code?: string } };
    assert(
      crossRes.status === 409 &&
        crossBody.error?.code === "EMAIL_ALREADY_REGISTERED",
      `Cross-tenant POST /api/settings/users harus 409 EMAIL_ALREADY_REGISTERED, dapat ${crossRes.status} ${JSON.stringify(crossBody)}`,
    );
    console.log(
      `✓ Proteksi lintas-tenant: email ${crossTenantEmail} ditolak 409 EMAIL_ALREADY_REGISTERED`,
    );
  } else {
    console.log("ℹ Tidak ada tenant kedua dengan owner berbeda; skip cek runtime EMAIL_ALREADY_REGISTERED");
  }

  // 3. Rate-limit login: 5x gagal -> percobaan ke-6 harus 429 + Retry-After
  const bruteIp = `198.51.100.${Math.floor(50 + Math.random() * 150)}`;
  const bruteEmail = `brute-${Date.now()}@apotek.local`;
  for (let i = 1; i <= 5; i++) {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": bruteIp,
      },
      body: JSON.stringify({ email: bruteEmail, password: "SalahPassword1" }),
    });
    assert(
      res.status === 401,
      `Percobaan login gagal #${i} harus 401, dapat ${res.status}`,
    );
  }
  const blockedRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": bruteIp,
    },
    body: JSON.stringify({ email: bruteEmail, password: "SalahPassword1" }),
  });
  const blockedJson = (await blockedRes.json()) as {
    error?: { code?: string };
  };
  assert(
    blockedRes.status === 429 &&
      blockedJson.error?.code === "RATE_LIMITED" &&
      Boolean(blockedRes.headers.get("retry-after")),
    `Percobaan #6 harus 429 RATE_LIMITED + Retry-After, dapat ${blockedRes.status} ${JSON.stringify(blockedJson)}`,
  );
  console.log("✓ Rate-limit login aktif: percobaan ke-6 diblokir 429 + Retry-After");

  // 4. Ubah password mandiri KASIR + verifikasi AuditLog + selalu restore
  let activeKasirCookie = kasirCookie;
  let changed = false;
  try {
    const changeRes = await fetch(`${BASE_URL}/api/auth/change-password`, {
      method: "POST",
      headers: {
        Cookie: activeKasirCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        currentPassword: "Apotek123!",
        newPassword: "Apotek456!",
        confirmPassword: "Apotek456!",
      }),
    });
    assert(
      changeRes.status === 200,
      `Ubah password mandiri harus 200, dapat ${changeRes.status}`,
    );
    changed = true;

    const oldFailRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "198.51.100.201",
      },
      body: JSON.stringify({
        email: "kasir@apotek.local",
        password: "Apotek123!",
      }),
    });
    assert(
      oldFailRes.status === 401,
      `Password lama harus ditolak 401, dapat ${oldFailRes.status}`,
    );

    activeKasirCookie = await login("kasir@apotek.local", "Apotek456!", {
      "x-forwarded-for": "198.51.100.201",
    });
    console.log("✓ Ubah password mandiri berhasil & login password baru sukses");
  } finally {
    if (changed) {
      const restoreRes = await fetch(`${BASE_URL}/api/auth/change-password`, {
        method: "POST",
        headers: {
          Cookie: activeKasirCookie,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currentPassword: "Apotek456!",
          newPassword: "Apotek123!",
          confirmPassword: "Apotek123!",
        }),
      });
      assert(
        restoreRes.status === 200,
        `Gagal mengembalikan password kasir ke Apotek123!, status ${restoreRes.status}`,
      );
      console.log("✓ Password kasir dikembalikan ke Apotek123!");
    }
  }

  const auditRes = await fetch(
    `${BASE_URL}/api/audit-logs?action=AUTH_PASSWORD_CHANGE&limit=10`,
    { headers: { Cookie: adminCookie } },
  );
  assert(auditRes.status === 200, `GET /api/audit-logs harus 200`);
  const auditJson = (await auditRes.json()) as {
    data: { items: Array<{ action: string; userEmail: string }> };
  };
  assert(
    auditJson.data.items.some(
      (i) =>
        i.action === "AUTH_PASSWORD_CHANGE" &&
        i.userEmail === "kasir@apotek.local",
    ),
    "Log AUTH_PASSWORD_CHANGE untuk kasir@apotek.local harus tercatat di AuditLog",
  );
  console.log("✓ AuditLog mencatat AUTH_PASSWORD_CHANGE");

  console.log("[smoke-tahap13] ALL CHECKS PASSED!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
