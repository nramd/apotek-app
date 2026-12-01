/**
 * Smoke test integrasi API Tahap 8 terhadap server Next.js + PostgreSQL lokal.
 * Jalankan: BASE_URL=http://localhost:3001 npx tsx scripts/smoke-tahap8.ts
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
  const suffix = Date.now().toString().slice(-5);

  // 1. Auto-bootstrap Akun Kas & Metode Pembayaran
  const accListRes = await api<{
    data: { id: string; code: string; name: string; currentBalance: string }[];
  }>("/api/finance/accounts");
  assert(
    accListRes.status === 200 && accListRes.body.data.length >= 3,
    "Bootstrap default CashAccount failed",
  );
  const kasUtama = accListRes.body.data.find((a) => a.code === "KAS-UTAMA");
  assert(kasUtama, "KAS-UTAMA missing");
  const kasStartBalance = Number(kasUtama.currentBalance);

  const pmGetRes = await api<{
    data: {
      channelId: string;
      label: string;
      cashAccountId: string | null;
      mdrPercent: string;
      isActive: boolean;
      notes: string | null;
    }[];
  }>("/api/settings/payment-methods");
  assert(
    pmGetRes.status === 200 && pmGetRes.body.data.length >= 5,
    "Bootstrap PaymentMethodConfig failed",
  );

  // PUT update MDR lalu kembalikan
  const updatedItems = pmGetRes.body.data.map((c) =>
    c.channelId === "QRIS" ? { ...c, mdrPercent: "0.50" } : c,
  );
  const pmPut1 = await api<{ data: { channelId: string; mdrPercent: string }[] }>(
    "/api/settings/payment-methods",
    { method: "PUT", body: JSON.stringify({ items: updatedItems }) },
  );
  assert(
    pmPut1.status === 200 &&
      pmPut1.body.data.find((x) => x.channelId === "QRIS")?.mdrPercent === "0.50",
    "Update QRIS MDR failed",
  );
  const pmPut2 = await api<{ data: unknown[] }>("/api/settings/payment-methods", {
    method: "PUT",
    body: JSON.stringify({ items: pmGetRes.body.data }),
  });
  assert(pmPut2.status === 200, "Restore payment method configs failed");

  // 2. Buat Akun Kas Baru dengan Opening Balance + Transfer Antar Kas + Guard 409
  const newAccRes = await api<{
    data: { id: string; code: string; currentBalance: string };
  }>("/api/finance/accounts", {
    method: "POST",
    body: JSON.stringify({
      code: `KAS_UJI_${suffix}`,
      name: `Kas Uji ${suffix}`,
      accountType: "CASH",
      openingBalance: "500000.00",
    }),
  });
  assert(
    newAccRes.status === 201 &&
      newAccRes.body.data.currentBalance === "500000.00",
    `Create CashAccount failed: ${JSON.stringify(newAccRes.body)}`,
  );
  const ujiAccId = newAccRes.body.data.id;

  const trfOkRes = await api<{ data: { outCode: string; inCode: string } }>(
    "/api/finance/transfers",
    {
      method: "POST",
      body: JSON.stringify({
        fromAccountId: ujiAccId,
        toAccountId: kasUtama.id,
        amount: "200000.00",
        transferDate: todayStr,
        notes: "Setoran smoke test",
      }),
    },
  );
  assert(
    trfOkRes.status === 201,
    `Cash transfer failed: ${JSON.stringify(trfOkRes.body)}`,
  );

  const trfOverRes = await api<{ error: { code: string } }>(
    "/api/finance/transfers",
    {
      method: "POST",
      body: JSON.stringify({
        fromAccountId: ujiAccId,
        toAccountId: kasUtama.id,
        amount: "9999999.00",
        transferDate: todayStr,
      }),
    },
  );
  assert(
    trfOverRes.status === 409,
    "Over-balance cash transfer must return 409",
  );

  // 3. Catat Beban Operasional Manual & cek Buku Kas
  const expenseRes = await api<{
    data: { id: string; code: string; balanceAfter: string };
  }>("/api/finance/cashbook", {
    method: "POST",
    body: JSON.stringify({
      cashAccountId: ujiAccId,
      transactionType: "OUT",
      category: "OPERATING_EXPENSE",
      expenseCategory: "Listrik & Air",
      amount: "50000.00",
      transactionDate: todayStr,
      description: `Bayar Listrik Smoke ${suffix}`,
    }),
  });
  assert(
    expenseRes.status === 201 &&
      expenseRes.body.data.balanceAfter === "250000.00",
    `Manual expense failed: ${JSON.stringify(expenseRes.body)}`,
  );

  const cashbookGet = await api<{
    data: { items: { id: string }[] };
  }>(`/api/finance/cashbook?cashAccountId=${ujiAccId}`);
  assert(
    cashbookGet.status === 200 &&
      cashbookGet.body.data.items.some((i) => i.id === expenseRes.body.data.id),
    "Manual expense missing from GET cashbook",
  );

  // 4. Lookup supplier, customer, warehouse, product
  const [whRes, supRes, custRes, prodRes] = await Promise.all([
    api<{ data: { id: string; isDefault: boolean }[] }>("/api/warehouses"),
    api<{ data: { id: string }[] }>("/api/contacts?type=SUPPLIER"),
    api<{ data: { id: string }[] }>("/api/contacts?type=CUSTOMER"),
    api<{ data: { id: string; name: string }[] }>("/api/products"),
  ]);
  const mainWh = whRes.body.data.find((w) => w.isDefault) ?? whRes.body.data[0];
  let supplierId = supRes.body.data[0]?.id;
  if (!supplierId) {
    const c = await api<{ data: { id: string } }>("/api/contacts", {
      method: "POST",
      body: JSON.stringify({
        contactType: "SUPPLIER",
        name: `PBF Smoke8 ${suffix}`,
        supplier: { creditPaymentDueInDays: 30 },
      }),
    });
    supplierId = c.body.data.id;
  }
  let customerId = custRes.body.data[0]?.id;
  if (!customerId) {
    const c = await api<{ data: { id: string } }>("/api/contacts", {
      method: "POST",
      body: JSON.stringify({
        contactType: "CUSTOMER",
        name: `Pasien Smoke8 ${suffix}`,
        customer: { totalReceivableLimit: "500000" },
      }),
    });
    customerId = c.body.data.id;
  }

  const prod =
    prodRes.body.data.find((p) => p.name.toLowerCase().includes("paracetamol")) ??
    prodRes.body.data[0];
  const prodDetail = await api<{
    data: { id: string; units: { id: string; isDefault: boolean }[] };
  }>(`/api/products/${prod.id}`);
  const unit =
    prodDetail.body.data.units.find((u) => u.isDefault) ??
    prodDetail.body.data.units[0];

  // 5. Pembelian KREDIT -> Utang Usaha -> Bayar Sebagian (PARTIAL) -> Guard 409 -> Lunasi (PAID)
  const purRes = await api<{
    data: { id: string; invoiceCode: string; grandTotal: string };
  }>("/api/purchasing", {
    method: "POST",
    body: JSON.stringify({
      supplierId,
      warehouseId: mainWh.id,
      invoiceCode: `SMK8-AP-${suffix}`,
      status: "POSTED",
      invoiceDate: todayStr,
      suppliedAt: todayStr,
      paymentMethod: "KREDIT",
      paymentDayTerm: 30,
      taxType: "NO_TAX",
      items: [
        {
          productId: prod.id,
          packagingUnitId: unit.id,
          qty: "4",
          baseValue: "2500.00",
          batchCode: `SMK8-B-${suffix}`,
          expireDate: "2028-12-31",
        },
      ],
    }),
  });
  assert(
    purRes.status === 201 && purRes.body.data.grandTotal === "10000.00",
    "Credit purchase creation failed",
  );

  const apRes1 = await api<{
    data: { invoices: { id: string; status: string; remainingAmount: string }[] };
  }>("/api/finance/payables");
  assert(
    apRes1.body.data.invoices.some(
      (i) => i.id === purRes.body.data.id && i.status === "UNPAID",
    ),
    "AP invoice not found as UNPAID",
  );

  const payApPart = await api<{ data: { id: string } }>(
    "/api/finance/payables/payments",
    {
      method: "POST",
      body: JSON.stringify({
        purchaseInvoiceId: purRes.body.data.id,
        cashAccountId: ujiAccId,
        paymentDate: todayStr,
        amount: "4000.00",
        paymentMethod: "TRANSFER",
      }),
    },
  );
  assert(payApPart.status === 201, "Partial AP payment failed");

  const payApOver = await api<{ error: { code: string } }>(
    "/api/finance/payables/payments",
    {
      method: "POST",
      body: JSON.stringify({
        purchaseInvoiceId: purRes.body.data.id,
        cashAccountId: ujiAccId,
        paymentDate: todayStr,
        amount: "7000.00",
        paymentMethod: "TRANSFER",
      }),
    },
  );
  assert(payApOver.status === 409, "AP overpayment must reject 409");

  const payApFull = await api<{ data: { id: string } }>(
    "/api/finance/payables/payments",
    {
      method: "POST",
      body: JSON.stringify({
        purchaseInvoiceId: purRes.body.data.id,
        cashAccountId: ujiAccId,
        paymentDate: todayStr,
        amount: "6000.00",
        paymentMethod: "TRANSFER",
      }),
    },
  );
  assert(payApFull.status === 201, "Full AP settlement failed");

  const apRes2 = await api<{
    data: { invoices: { id: string; status: string; remainingAmount: string }[] };
  }>("/api/finance/payables");
  assert(
    apRes2.body.data.invoices.some(
      (i) =>
        i.id === purRes.body.data.id &&
        i.status === "PAID" &&
        i.remainingAmount === "0.00",
    ),
    "AP invoice status must become PAID",
  );

  // 6. Penjualan CREDIT -> Piutang Usaha -> Guard 409 -> Lunasi (PAID) -> Limit Piutang Pulih
  const saleCreditRes = await api<{
    data: { id: string; sysInvoiceCode: string; grandTotal: string };
  }>("/api/selling", {
    method: "POST",
    body: JSON.stringify({
      warehouseId: mainWh.id,
      customerId,
      items: [{ productId: prod.id, packagingUnitId: unit.id, qty: "2" }],
      payments: [
        {
          channelId: "CREDIT",
          label: "Kredit",
          amount: "5000.00",
          paymentDueDate: todayStr,
        },
      ],
    }),
  });
  assert(
    saleCreditRes.status === 201,
    `Credit sale failed: ${JSON.stringify(saleCreditRes.body)}`,
  );

  const arOver = await api<{ error: { code: string } }>(
    "/api/finance/receivables/payments",
    {
      method: "POST",
      body: JSON.stringify({
        saleInvoiceId: saleCreditRes.body.data.id,
        cashAccountId: ujiAccId,
        paymentDate: todayStr,
        amount: "999999.00",
        channelId: "PETTYCASH",
      }),
    },
  );
  assert(arOver.status === 409, "AR overpayment must reject 409");

  const arList = await api<{
    data: {
      invoices: { id: string; remainingAmount: string; status: string }[];
    };
  }>("/api/finance/receivables");
  const targetAr = arList.body.data.invoices.find(
    (i) => i.id === saleCreditRes.body.data.id,
  );
  assert(targetAr && targetAr.status === "UNPAID", "AR invoice missing");

  const arPay = await api<{ data: { code: string } }>(
    "/api/finance/receivables/payments",
    {
      method: "POST",
      body: JSON.stringify({
        saleInvoiceId: saleCreditRes.body.data.id,
        cashAccountId: ujiAccId,
        paymentDate: todayStr,
        amount: targetAr.remainingAmount,
        channelId: "PETTYCASH",
      }),
    },
  );
  assert(arPay.status === 201, "AR full settlement failed");

  const arListAfter = await api<{
    data: { invoices: { id: string; status: string }[] };
  }>("/api/finance/receivables");
  assert(
    arListAfter.body.data.invoices.some(
      (i) => i.id === saleCreditRes.body.data.id && i.status === "PAID",
    ),
    "AR invoice must become PAID",
  );

  // 7. POS Cash Sale otomatis menambah saldo KAS-UTAMA di Buku Kas
  const posCashRes = await api<{
    data: { id: string; grandTotal: string };
  }>("/api/selling", {
    method: "POST",
    body: JSON.stringify({
      warehouseId: mainWh.id,
      items: [{ productId: prod.id, packagingUnitId: unit.id, qty: "2" }],
      payments: [
        { channelId: "PETTYCASH", label: "Uang Tunai", amount: "10000.00" },
      ],
    }),
  });
  assert(posCashRes.status === 201, "POS cash sale failed");

  const accAfterRes = await api<{
    data: { id: string; code: string; currentBalance: string }[];
  }>("/api/finance/accounts");
  const kasAfter = accAfterRes.body.data.find((a) => a.code === "KAS-UTAMA");
  assert(kasAfter, "KAS-UTAMA missing after checks");
  const expectedKasBalance =
    kasStartBalance + 200000 + Number(posCashRes.body.data.grandTotal);
  assert(
    Math.abs(Number(kasAfter.currentBalance) - expectedKasBalance) < 0.01,
    `KAS-UTAMA balance mismatch: got ${kasAfter.currentBalance}, expected ${expectedKasBalance}`,
  );

  console.log(
    "SMOKE TEST TAHAP 8 PASS:",
    JSON.stringify({
      kasUtamaBefore: kasStartBalance,
      kasUtamaAfter: Number(kasAfter.currentBalance),
      ujiAccCode: newAccRes.body.data.code,
      apInvoice: purRes.body.data.invoiceCode,
      arInvoice: saleCreditRes.body.data.sysInvoiceCode,
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
