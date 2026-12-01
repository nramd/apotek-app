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
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": `198.51.100.${Math.floor(10 + Math.random() * 200)}`,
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
  console.log(`[smoke-tahap14] Target: ${BASE_URL}`);

  // 1. Security HTTP Headers pada /login
  const loginPageRes = await fetch(`${BASE_URL}/login`);
  assert(loginPageRes.status === 200, `GET /login harus 200, dapat ${loginPageRes.status}`);
  assert(
    loginPageRes.headers.get("x-frame-options") === "DENY",
    `Header X-Frame-Options harus DENY, dapat ${loginPageRes.headers.get("x-frame-options")}`,
  );
  assert(
    loginPageRes.headers.get("x-content-type-options") === "nosniff",
    `Header X-Content-Type-Options harus nosniff, dapat ${loginPageRes.headers.get("x-content-type-options")}`,
  );
  assert(
    Boolean(loginPageRes.headers.get("referrer-policy")),
    "Header Referrer-Policy harus terpasang",
  );
  console.log("✓ Security HTTP Headers (X-Frame-Options, nosniff, Referrer-Policy) terpasang");

  // 2. RBAC pada /api/reports/export
  const [kasirCookie, apotekerCookie, adminCookie] = await Promise.all([
    login("kasir@apotek.local", "Apotek123!"),
    login("apoteker@apotek.local", "Apotek123!"),
    login("admin@apotek.local", "Apotek123!"),
  ]);

  const kasirPl = await fetch(
    `${BASE_URL}/api/reports/export?type=laba-rugi&format=csv`,
    { headers: { Cookie: kasirCookie } },
  );
  assert(kasirPl.status === 403, `KASIR export laba-rugi harus 403, dapat ${kasirPl.status}`);

  const kasirCash = await fetch(
    `${BASE_URL}/api/reports/export?type=buku-kas&format=csv`,
    { headers: { Cookie: kasirCookie } },
  );
  assert(kasirCash.status === 403, `KASIR export buku-kas harus 403, dapat ${kasirCash.status}`);

  const apotekerCash = await fetch(
    `${BASE_URL}/api/reports/export?type=buku-kas&format=csv`,
    { headers: { Cookie: apotekerCookie } },
  );
  assert(
    apotekerCash.status === 403,
    `APOTEKER export buku-kas harus 403, dapat ${apotekerCash.status}`,
  );

  const apotekerPl = await fetch(
    `${BASE_URL}/api/reports/export?type=laba-rugi&format=csv`,
    { headers: { Cookie: apotekerCookie } },
  );
  assert(
    apotekerPl.status === 200,
    `APOTEKER export laba-rugi harus 200, dapat ${apotekerPl.status}`,
  );
  console.log("✓ RBAC GET /api/reports/export diverifikasi untuk KASIR dan APOTEKER");

  // 3. Validasi Magic Bytes di POST /api/uploads/invoice-image
  const fakeImgForm = new FormData();
  fakeImgForm.append(
    "file",
    new File(["not-a-real-jpeg-binary-payload-012345"], "fake.jpg", {
      type: "image/jpeg",
    }),
  );
  const uploadRes = await fetch(`${BASE_URL}/api/uploads/invoice-image`, {
    method: "POST",
    headers: { Cookie: adminCookie },
    body: fakeImgForm,
  });
  const uploadJson = (await uploadRes.json()) as { error?: { code?: string } };
  assert(
    uploadRes.status === 400 &&
      uploadJson.error?.code === "INVALID_FILE_SIGNATURE",
    `Upload palsu harus ditolak 400 INVALID_FILE_SIGNATURE, dapat ${uploadRes.status} ${JSON.stringify(uploadJson)}`,
  );
  console.log("✓ Magic bytes upload menolak file teks ber-MIME image/jpeg (400 INVALID_FILE_SIGNATURE)");

  // 4. Import CSV API + skip duplicate SKU + bersihkan kembali produk uji
  const uniqueSku = `SMOKE14-${Date.now()}`;
  const testRow = {
    name: `Produk Uji Smoke 14 (${uniqueSku})`,
    sku: uniqueSku,
    drugClassification: "BIASA",
    unitCode: "STRIP",
    unitLabel: "Strip",
    buyPrice: "4000",
    sellPrice: "6000",
    hetPrice: "7000",
    stockMinimum: 5,
    initialStock: "0",
  };

  let createdProductId: string | null = null;
  try {
    const imp1Res = await fetch(`${BASE_URL}/api/products/import`, {
      method: "POST",
      headers: {
        Cookie: adminCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        skipDuplicateSku: true,
        rows: [testRow],
      }),
    });
    const imp1Json = (await imp1Res.json()) as {
      data?: {
        importedCount: number;
        skippedCount: number;
        importedProductIds: string[];
      };
    };
    assert(
      imp1Res.status === 201 &&
        imp1Json.data?.importedCount === 1 &&
        imp1Json.data.importedProductIds.length === 1,
      `Import pertama harus 201 & importedCount=1, dapat ${imp1Res.status} ${JSON.stringify(imp1Json)}`,
    );
    createdProductId = imp1Json.data.importedProductIds[0];

    const imp2Res = await fetch(`${BASE_URL}/api/products/import`, {
      method: "POST",
      headers: {
        Cookie: adminCookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        skipDuplicateSku: true,
        rows: [testRow],
      }),
    });
    const imp2Json = (await imp2Res.json()) as {
      data?: { importedCount: number; skippedCount: number };
    };
    assert(
      imp2Res.status === 201 &&
        imp2Json.data?.importedCount === 0 &&
        imp2Json.data?.skippedCount === 1,
      `Import ulang SKU duplikat harus skip 1, dapat ${imp2Res.status} ${JSON.stringify(imp2Json)}`,
    );
    console.log("✓ POST /api/products/import (import baru & skip SKU duplikat) lulus");
  } finally {
    if (createdProductId) {
      const delRes = await fetch(
        `${BASE_URL}/api/products/${createdProductId}`,
        {
          method: "DELETE",
          headers: { Cookie: adminCookie },
        },
      );
      assert(
        delRes.status === 200 || delRes.status === 204,
        `Gagal membersihkan produk uji ${createdProductId}, status ${delRes.status}`,
      );
      console.log(`✓ Produk uji ${createdProductId} dibersihkan`);
    }
  }

  console.log("[smoke-tahap14] ALL CHECKS PASSED!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
