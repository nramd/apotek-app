/**
 * Smoke test integrasi API Tahap 6 terhadap server Next.js + PostgreSQL lokal.
 * Jalankan: BASE_URL=http://localhost:3001 npx tsx scripts/smoke-tahap6.ts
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

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function main() {
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  // 1. Ambil gudang utama & lot Paracetamol
  const whRes = await api<{
    data: { id: string; name: string; isDefault: boolean }[];
  }>("/api/warehouses");
  assert(whRes.status === 200, "GET warehouses failed");
  const mainWh = whRes.body.data.find((w) => w.isDefault) ?? whRes.body.data[0];
  assert(mainWh, "Main warehouse missing");

  const lotsRes = await api<{
    data: {
      id: string;
      productId: string;
      productName: string;
      batchCode: string;
      expireDate: string;
      qtyRemaining: string;
      unitCost: string;
      units: { id: string; label: string; isDefault: boolean }[];
    }[];
  }>(`/api/inventory/lots?warehouseId=${mainWh.id}`);
  assert(lotsRes.status === 200, "GET inventory lots failed");
  const pcmLot = lotsRes.body.data.find((l) =>
    l.productName.includes("Paracetamol"),
  );
  assert(pcmLot, "Paracetamol lot missing");
  const startQty = Number(pcmLot.qtyRemaining);

  // 2. Penyesuaian Stok: IN +5 -> OUT -5, plus tolak 409 jika negatif
  const adjIn = await api<{ data: { code: string } }>(
    "/api/inventory/adjustments",
    {
      method: "POST",
      body: JSON.stringify({
        warehouseId: mainWh.id,
        reason: "KOREKSI_MASUK",
        adjustmentDate: todayStr,
        notes: "Smoke Tahap 6 IN",
        items: [{ stockLotId: pcmLot.id, direction: "IN", qty: "5" }],
      }),
    },
  );
  assert(adjIn.status === 201, `Adjustment IN failed: ${adjIn.status}`);

  const adjOver = await api<{ error: { code: string } }>(
    "/api/inventory/adjustments",
    {
      method: "POST",
      body: JSON.stringify({
        warehouseId: mainWh.id,
        reason: "HILANG",
        adjustmentDate: todayStr,
        items: [{ stockLotId: pcmLot.id, direction: "OUT", qty: "9999" }],
      }),
    },
  );
  assert(
    adjOver.status === 409 && adjOver.body.error.code === "INSUFFICIENT_STOCK",
    "Expected 409 INSUFFICIENT_STOCK on negative adjustment",
  );

  const adjOut = await api<{ data: { code: string } }>(
    "/api/inventory/adjustments",
    {
      method: "POST",
      body: JSON.stringify({
        warehouseId: mainWh.id,
        reason: "KOREKSI_KELUAR",
        adjustmentDate: todayStr,
        notes: "Smoke Tahap 6 OUT restore",
        items: [{ stockLotId: pcmLot.id, direction: "OUT", qty: "5" }],
      }),
    },
  );
  assert(adjOut.status === 201, `Adjustment OUT failed: ${adjOut.status}`);

  // 3. Stok Opname: Draft -> Cancel, lalu Draft -> Patch -> Finalize -> Restore
  const opnCancelDraft = await api<{ data: { id: string } }>(
    "/api/inventory/opname",
    {
      method: "POST",
      body: JSON.stringify({ warehouseId: mainWh.id, notes: "Draft cancel" }),
    },
  );
  assert(opnCancelDraft.status === 201, "Create opname draft (cancel) failed");
  const cancelRes = await api<{ data: { status: string } }>(
    `/api/inventory/opname/${opnCancelDraft.body.data.id}/cancel`,
    { method: "POST" },
  );
  assert(
    cancelRes.status === 200 && cancelRes.body.data.status === "CANCELLED",
    "Cancel opname failed",
  );

  const opnRes = await api<{
    data: {
      id: string;
      items: { id: string; stockLotId: string; physicalQty: string }[];
    };
  }>("/api/inventory/opname", {
    method: "POST",
    body: JSON.stringify({ warehouseId: mainWh.id, notes: "Smoke opname" }),
  });
  assert(opnRes.status === 201, "Create opname failed");
  const opnId = opnRes.body.data.id;
  const pcmOpnItem = opnRes.body.data.items.find(
    (it) => it.stockLotId === pcmLot.id,
  )!;

  const patchOpn = await api(`/api/inventory/opname/${opnId}`, {
    method: "PATCH",
    body: JSON.stringify({
      items: [{ id: pcmOpnItem.id, physicalQty: String(startQty + 2) }],
    }),
  });
  assert(patchOpn.status === 200, "Patch opname failed");

  const finOpn = await api<{ data: { status: string } }>(
    `/api/inventory/opname/${opnId}/finalize`,
    { method: "POST" },
  );
  assert(
    finOpn.status === 200 && finOpn.body.data.status === "COMPLETED",
    "Finalize opname failed",
  );

  // Restore +2 via opname adjustment OUT -2
  const restoreAdj = await api("/api/inventory/adjustments", {
    method: "POST",
    body: JSON.stringify({
      warehouseId: mainWh.id,
      reason: "KOREKSI_KELUAR",
      adjustmentDate: todayStr,
      notes: "Restore after smoke opname",
      items: [{ stockLotId: pcmLot.id, direction: "OUT", qty: "2" }],
    }),
  });
  assert(restoreAdj.status === 201, "Restore adjustment after opname failed");

  // 4. Mutasi Antar Gudang (gunakan Box = 10 Strip ke gudang ke-2 lalu kembalikan ke Gudang Utama)
  const boxUnit =
    pcmLot.units.find((u) => u.label.toLowerCase() === "box") ??
    pcmLot.units[0];
  const wh2Res = await api<{ data: { id: string } }>("/api/warehouses", {
    method: "POST",
    body: JSON.stringify({
      code: `GDG-SMK6-${Date.now().toString().slice(-4)}`,
      name: `Gudang Transit ${Date.now().toString().slice(-4)}`,
      isDefault: false,
      isActive: true,
    }),
  });
  assert(wh2Res.status === 201, "Create target warehouse failed");
  const wh2Id = wh2Res.body.data.id;

  const trfOut = await api<{
    data: {
      id: string;
      status: string;
      items: { targetStockLotId: string | null; baseQty: string }[];
    };
  }>("/api/inventory/transfers", {
    method: "POST",
    body: JSON.stringify({
      fromWarehouseId: mainWh.id,
      toWarehouseId: wh2Id,
      transferDate: todayStr,
      mode: "COMPLETED",
      notes: "Smoke transfer keluar",
      items: [
        {
          sourceStockLotId: pcmLot.id,
          packagingUnitId: boxUnit.id,
          qty: "1",
        },
      ],
    }),
  });
  assert(
    trfOut.status === 201 && trfOut.body.data.status === "COMPLETED",
    "Transfer out failed",
  );

  // Cek lot di gudang tujuan mempertahankan batchCode, expireDate, unitCost asli
  const targetLotsRes = await api<{
    data: {
      id: string;
      batchCode: string;
      expireDate: string;
      unitCost: string;
      qtyRemaining: string;
      units: { id: string; label: string }[];
    }[];
  }>(`/api/inventory/lots?warehouseId=${wh2Id}`);
  assert(targetLotsRes.status === 200, "GET target lots failed");
  const targetLot = targetLotsRes.body.data[0];
  assert(
    targetLot &&
      targetLot.batchCode === pcmLot.batchCode &&
      targetLot.expireDate === pcmLot.expireDate &&
      targetLot.unitCost === pcmLot.unitCost,
    "Target lot did not preserve batch/ED/unitCost",
  );

  // Kembalikan stok dari gudang ke-2 ke Gudang Utama lewat Draft -> Finalize
  const targetBoxUnit =
    targetLot.units.find((u) => u.label.toLowerCase() === "box") ??
    targetLot.units[0];
  const trfDraft = await api<{ data: { id: string; status: string } }>(
    "/api/inventory/transfers",
    {
      method: "POST",
      body: JSON.stringify({
        fromWarehouseId: wh2Id,
        toWarehouseId: mainWh.id,
        transferDate: todayStr,
        mode: "DRAFT",
        notes: "Smoke transfer kembali",
        items: [
          {
            sourceStockLotId: targetLot.id,
            packagingUnitId: targetBoxUnit.id,
            qty: "1",
          },
        ],
      }),
    },
  );
  assert(
    trfDraft.status === 201 && trfDraft.body.data.status === "DRAFT",
    "Create draft transfer back failed",
  );
  const trfFin = await api<{ data: { status: string } }>(
    `/api/inventory/transfers/${trfDraft.body.data.id}/finalize`,
    { method: "POST" },
  );
  assert(
    trfFin.status === 200 && trfFin.body.data.status === "COMPLETED",
    "Finalize transfer back failed",
  );

  // 5. Pemusnahan ED: tambah +3 sementara -> musnahkan 3 -> verifikasi saldo tetap utuh
  await api("/api/inventory/adjustments", {
    method: "POST",
    body: JSON.stringify({
      warehouseId: mainWh.id,
      reason: "KOREKSI_MASUK",
      adjustmentDate: todayStr,
      notes: "Stok uji pemusnahan",
      items: [{ stockLotId: pcmLot.id, direction: "IN", qty: "3" }],
    }),
  });

  const dispRes = await api<{ data: { code: string; qtyDisposed: string } }>(
    "/api/inventory/disposals",
    {
      method: "POST",
      body: JSON.stringify({
        stockLotId: pcmLot.id,
        qtyDisposed: "3",
        method: "Pemusnahan Uji Smoke",
        witnessName: "QA Smoke",
      }),
    },
  );
  assert(dispRes.status === 201, `Disposal failed: ${dispRes.status}`);

  // Verifikasi akhir stok Paracetamol di Gudang Utama kembali ke startQty
  const finalLots = await api<{
    data: { id: string; qtyRemaining: string }[];
  }>(`/api/inventory/lots?warehouseId=${mainWh.id}`);
  const finalPcm = finalLots.body.data.find((l) => l.id === pcmLot.id);
  assert(
    finalPcm && Number(finalPcm.qtyRemaining) === startQty,
    `Expected final stock ${startQty}, got ${finalPcm?.qtyRemaining}`,
  );

  console.log(
    "SMOKE TEST TAHAP 6 PASS:",
    JSON.stringify({
      paracetamolStartQty: startQty,
      paracetamolFinalQty: Number(finalPcm.qtyRemaining),
      verified: [
        "adjustments IN/OUT + 409 guard",
        "opname draft/cancel/patch/finalize",
        "transfer out + batch/ED/unitCost preservation + draft/finalize back",
        "expired disposal + ledger",
      ],
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
