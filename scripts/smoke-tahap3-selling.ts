/**
 * Smoke test integrasi Kasir POS FEFO, Split-Lot, Peringatan ED, SIPNAP, dan Void.
 * Jalankan saat server aktif: npx tsx scripts/smoke-tahap3-selling.ts
 */
import "dotenv/config";
import { DrugClassification, Prisma, PrismaClient } from "@prisma/client";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const prisma = new PrismaClient();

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
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function main() {
  const apotek = await prisma.apotek.findUniqueOrThrow({ where: { code: "APT-001" } });
  const warehouse = await prisma.warehouse.findFirstOrThrow({
    where: { apotekId: apotek.id, isDefault: true },
  });

  const ts = Date.now();
  const fefoProd = await prisma.product.create({
    data: {
      apotekId: apotek.id,
      name: `Smoke FEFO ${ts}`,
      sku: `SMK-FEFO-${ts}`,
      drugClassification: DrugClassification.BIASA,
      packagingUnits: {
        create: {
          code: "key_strip",
          label: "Strip",
          isDefault: true,
          dividend: new Prisma.Decimal("1"),
          divisor: new Prisma.Decimal("1"),
        },
      },
    },
    include: { packagingUnits: true },
  });

  const unitId = fefoProd.packagingUnits[0].id;
  await prisma.priceSellTier.createMany({
    data: [
      {
        productId: fefoProd.id,
        packagingUnitId: unitId,
        value: new Prisma.Decimal("2500.00"),
        minQty: null,
      },
      {
        productId: fefoProd.id,
        packagingUnitId: unitId,
        value: new Prisma.Decimal("1500.00"),
        minQty: 10,
      },
    ],
  });

  const lotA = await prisma.stockLot.create({
    data: {
      apotekId: apotek.id,
      productId: fefoProd.id,
      warehouseId: warehouse.id,
      batchCode: "LOT-A-EARLY",
      expireDate: new Date("2027-03-01T00:00:00.000Z"),
      unitCost: new Prisma.Decimal("900.0000"),
      qtyInitial: new Prisma.Decimal("10.0000"),
      qtyRemaining: new Prisma.Decimal("10.0000"),
      suppliedAt: new Date("2026-11-01T00:00:00.000Z"),
    },
  });

  const lotB = await prisma.stockLot.create({
    data: {
      apotekId: apotek.id,
      productId: fefoProd.id,
      warehouseId: warehouse.id,
      batchCode: "LOT-B-LATER",
      expireDate: new Date("2027-09-01T00:00:00.000Z"),
      unitCost: new Prisma.Decimal("1100.0000"),
      qtyInitial: new Prisma.Decimal("20.0000"),
      qtyRemaining: new Prisma.Decimal("20.0000"),
      suppliedAt: new Date("2026-11-02T00:00:00.000Z"),
    },
  });

  const narcProd = await prisma.product.create({
    data: {
      apotekId: apotek.id,
      name: `Smoke Narkotika ${ts}`,
      sku: `SMK-NARC-${ts}`,
      drugClassification: DrugClassification.NARKOTIKA,
      isPrescriptionRequired: true,
      packagingUnits: {
        create: {
          code: "key_tab",
          label: "Tablet",
          isDefault: true,
          dividend: new Prisma.Decimal("1"),
          divisor: new Prisma.Decimal("1"),
        },
      },
    },
    include: { packagingUnits: true },
  });

  await prisma.priceSellTier.create({
    data: {
      productId: narcProd.id,
      packagingUnitId: narcProd.packagingUnits[0].id,
      value: new Prisma.Decimal("5000.00"),
      minQty: null,
    },
  });

  const narcLot = await prisma.stockLot.create({
    data: {
      apotekId: apotek.id,
      productId: narcProd.id,
      warehouseId: warehouse.id,
      batchCode: "NARC-01",
      expireDate: new Date("2028-01-01T00:00:00.000Z"),
      unitCost: new Prisma.Decimal("3000.0000"),
      qtyInitial: new Prisma.Decimal("5.0000"),
      qtyRemaining: new Prisma.Decimal("5.0000"),
      suppliedAt: new Date("2026-11-01T00:00:00.000Z"),
    },
  });

  const createdSaleIds: string[] = [];

  try {
    // 1. Split-lot FEFO (15 Strip = 10 dari LOT-A + 5 dari LOT-B) & tier grosir 1500
    const sale1 = await api<{
      data: {
        id: string;
        sysInvoiceCode: string;
        grandTotal: string;
        changeAmount: string;
        totalCogs: string;
        payments: unknown[];
        mutations: { batchCode: string; qtyDelta: string }[];
      };
    }>("/api/selling", {
      method: "POST",
      body: JSON.stringify({
        items: [{ productId: fefoProd.id, packagingUnitId: unitId, qty: "15" }],
        payments: [
          { channelId: "PETTYCASH", label: "Uang Tunai", amount: "25000.00" },
          { channelId: "CREDIT", label: "Kredit", amount: "0" },
        ],
      }),
    });
    assert(sale1.status === 201, `Sale 1 status ${sale1.status}`);
    createdSaleIds.push(sale1.body.data.id);

    assert(sale1.body.data.grandTotal === "22500.00", `grandTotal ${sale1.body.data.grandTotal}`);
    assert(sale1.body.data.changeAmount === "2500.00", `change ${sale1.body.data.changeAmount}`);
    assert(sale1.body.data.totalCogs === "14500.0000", `cogs ${sale1.body.data.totalCogs}`);
    assert(sale1.body.data.payments.length === 1, "Zero payment must be ignored");
    assert(sale1.body.data.mutations.length === 2, "Expected 2 split-lot mutations");
    assert(sale1.body.data.mutations[0].batchCode === "LOT-A-EARLY", "First lot must be LOT-A-EARLY");
    assert(sale1.body.data.mutations[1].batchCode === "LOT-B-LATER", "Second lot must be LOT-B-LATER");

    // 2. Stok kurang -> 409 INSUFFICIENT_STOCK
    const overSell = await api<{ error: { code: string } }>("/api/selling", {
      method: "POST",
      body: JSON.stringify({
        items: [{ productId: fefoProd.id, packagingUnitId: unitId, qty: "20" }],
        payments: [{ channelId: "PETTYCASH", label: "Uang Tunai", amount: "50000" }],
      }),
    });
    assert(
      overSell.status === 409 && overSell.body.error.code === "INSUFFICIENT_STOCK",
      `Expected 409 INSUFFICIENT_STOCK, got ${overSell.status}`,
    );

    // 3. Batch kedaluwarsa -> 409 EXPIRED_BATCH_WARNING -> konfirmasi -> 201
    const lotExpired = await prisma.stockLot.create({
      data: {
        apotekId: apotek.id,
        productId: fefoProd.id,
        warehouseId: warehouse.id,
        batchCode: "LOT-EXPIRED",
        expireDate: new Date("2026-01-01T00:00:00.000Z"),
        unitCost: new Prisma.Decimal("800.0000"),
        qtyInitial: new Prisma.Decimal("5.0000"),
        qtyRemaining: new Prisma.Decimal("5.0000"),
        suppliedAt: new Date("2025-01-01T00:00:00.000Z"),
      },
    });

    const edWarn = await api<{ error: { code: string } }>("/api/selling", {
      method: "POST",
      body: JSON.stringify({
        ignoreMinimumEdWarning: false,
        items: [{ productId: fefoProd.id, packagingUnitId: unitId, qty: "2" }],
        payments: [{ channelId: "PETTYCASH", label: "Uang Tunai", amount: "5000" }],
      }),
    });
    assert(
      edWarn.status === 409 && edWarn.body.error.code === "EXPIRED_BATCH_WARNING",
      `Expected 409 EXPIRED_BATCH_WARNING, got ${edWarn.status}`,
    );

    const edConfirm = await api<{ data: { id: string } }>("/api/selling", {
      method: "POST",
      body: JSON.stringify({
        ignoreMinimumEdWarning: true,
        items: [{ productId: fefoProd.id, packagingUnitId: unitId, qty: "2" }],
        payments: [{ channelId: "PETTYCASH", label: "Uang Tunai", amount: "5000" }],
      }),
    });
    assert(edConfirm.status === 201, "Expected 201 when ignoreMinimumEdWarning=true");
    createdSaleIds.push(edConfirm.body.data.id);

    // 4. Narkotika tanpa pasien & dokter SIPNAP -> 400 SIPNAP_INCOMPLETE
    const narcFail = await api<{ error: { code: string } }>("/api/selling", {
      method: "POST",
      body: JSON.stringify({
        items: [
          {
            productId: narcProd.id,
            packagingUnitId: narcProd.packagingUnits[0].id,
            qty: "1",
          },
        ],
        payments: [{ channelId: "PETTYCASH", label: "Uang Tunai", amount: "5000" }],
      }),
    });
    assert(
      narcFail.status === 400 && narcFail.body.error.code === "SIPNAP_INCOMPLETE",
      `Expected 400 SIPNAP_INCOMPLETE, got ${narcFail.status}`,
    );

    // 5. Void sale 1 -> stok Lot A kembali 10 dan Lot B kembali 20
    const voidRes = await api<{ data: { isVoided: boolean } }>(
      `/api/selling/${sale1.body.data.id}/void`,
      {
        method: "POST",
        body: JSON.stringify({ voidedNotes: "Smoke test void FEFO" }),
      },
    );
    assert(voidRes.status === 200 && voidRes.body.data.isVoided, "Expected void 200");

    const lotAAfter = await prisma.stockLot.findUniqueOrThrow({ where: { id: lotA.id } });
    const lotBAfter = await prisma.stockLot.findUniqueOrThrow({ where: { id: lotB.id } });
    assert(lotAAfter.qtyRemaining.eq(10), `Expected Lot A restored to 10, got ${lotAAfter.qtyRemaining}`);
    assert(lotBAfter.qtyRemaining.eq(20), `Expected Lot B restored to 20, got ${lotBAfter.qtyRemaining}`);

    console.log("Smoke test Kasir POS FEFO Tahap 3 LULUS:", {
      sysInvoiceCode: sale1.body.data.sysInvoiceCode,
      splitMutations: sale1.body.data.mutations,
      cogsTotal: sale1.body.data.totalCogs,
    });

    void lotExpired;
  } finally {
    if (createdSaleIds.length > 0) {
      await prisma.stockMutation.deleteMany({
        where: { saleInvoiceId: { in: createdSaleIds } },
      });
      await prisma.saleInvoice.deleteMany({
        where: { id: { in: createdSaleIds } },
      });
    }
    await prisma.stockLot.deleteMany({
      where: { productId: { in: [fefoProd.id, narcProd.id] } },
    });
    await prisma.product.deleteMany({
      where: { id: { in: [fefoProd.id, narcProd.id] } },
    });
    void narcLot;
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
