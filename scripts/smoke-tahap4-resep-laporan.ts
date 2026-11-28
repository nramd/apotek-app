/**
 * Smoke test integrasi Tahap 4: Template Racikan, Resep OPEN (tanpa potong stok),
 * Validasi SIPNAP, Checkout Resep di Kasir (PRESCRIPTION_OUT + anti-double-redeem),
 * Void mengembalikan status OPEN, dan Laporan SIPNAP.
 * Jalankan saat server aktif: npx tsx scripts/smoke-tahap4-resep-laporan.ts
 */
import "dotenv/config";
import { ContactType, DrugClassification, Prisma, PrismaClient } from "@prisma/client";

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
  const pcm = await prisma.product.findFirstOrThrow({
    where: { apotekId: apotek.id, sku: "OBT-PCM-500" },
    include: { packagingUnits: true },
  });
  const stripUnit = pcm.packagingUnits.find((u) => u.isDefault)!;

  // Buat pasien & dokter lengkap (plus 1 produk psikotropika sementara)
  const ts = Date.now();
  const customer = await prisma.contact.create({
    data: {
      apotekId: apotek.id,
      contactType: ContactType.CUSTOMER,
      name: `Pasien Rx ${ts}`,
      address: "Jl. Mawar No. 10, Jakarta",
      customerProfile: {
        create: {
          apotekId: apotek.id,
          contactCode: `CUS9${String(ts).slice(-5)}`,
          medicalRecordCode: `EMR9${String(ts).slice(-5)}`,
        },
      },
    },
  });
  const doctorIncomplete = await prisma.contact.create({
    data: {
      apotekId: apotek.id,
      contactType: ContactType.PHYSICIAN,
      name: `dr. Tanpa Alamat ${ts}`,
      address: null,
      physicianProfile: { create: { sip: `SIP-INC-${ts}` } },
    },
  });
  const doctorComplete = await prisma.contact.create({
    data: {
      apotekId: apotek.id,
      contactType: ContactType.PHYSICIAN,
      name: `dr. Lengkap ${ts}`,
      address: "Klinik Sehat Jl. Melati 5",
      physicianProfile: { create: { sip: `SIP-OK-${ts}` } },
    },
  });

  const psychProd = await prisma.product.create({
    data: {
      apotekId: apotek.id,
      name: `Smoke Psikotropika ${ts}`,
      sku: `SMK-PSY-${ts}`,
      drugClassification: DrugClassification.PSIKOTROPIKA,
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
      productId: psychProd.id,
      packagingUnitId: psychProd.packagingUnits[0].id,
      value: new Prisma.Decimal("4000.00"),
      minQty: null,
    },
  });
  const psychLot = await prisma.stockLot.create({
    data: {
      apotekId: apotek.id,
      productId: psychProd.id,
      warehouseId: warehouse.id,
      batchCode: "PSY-01",
      expireDate: new Date("2028-05-01T00:00:00.000Z"),
      unitCost: new Prisma.Decimal("2000.0000"),
      qtyInitial: new Prisma.Decimal("10.0000"),
      qtyRemaining: new Prisma.Decimal("10.0000"),
      suppliedAt: new Date("2026-11-01T00:00:00.000Z"),
    },
  });

  let tplId = "";
  let rxId = "";
  let saleId = "";

  try {
    // 1. Buat Template Racikan -> tidak mengurangi stok
    const tplRes = await api<{ data: { id: string } }>("/api/concoctions", {
      method: "POST",
      body: JSON.stringify({
        name: `Puyer Smoke ${ts}`,
        notes: "3x1",
        ingredients: [
          { productId: pcm.id, packagingUnitId: stripUnit.id, qty: "1" },
        ],
      }),
    });
    assert(tplRes.status === 201, `Create template status ${tplRes.status}`);
    tplId = tplRes.body.data.id;

    // 2. Resep Psikotropika dengan dokter tanpa alamat -> 400 SIPNAP_INCOMPLETE
    const rxFail = await api<{ error: { code: string } }>("/api/prescriptions", {
      method: "POST",
      body: JSON.stringify({
        prescriptionDate: "2026-11-28",
        customerId: customer.id,
        physicianId: doctorIncomplete.id,
        items: [
          {
            productId: psychProd.id,
            packagingUnitId: psychProd.packagingUnits[0].id,
            qty: "2",
          },
        ],
      }),
    });
    assert(
      rxFail.status === 400 && rxFail.body.error.code === "SIPNAP_INCOMPLETE",
      `Expected 400 SIPNAP_INCOMPLETE on Rx, got ${rxFail.status}`,
    );

    // 3. Buat Resep OPEN (1 racikan Paracetamol 1 Strip + 2 Tablet Psikotropika) -> stok belum berkurang
    const rxCreate = await api<{
      data: { id: string; handlingStatus: string; grandTotal: string };
    }>("/api/prescriptions", {
      method: "POST",
      body: JSON.stringify({
        prescriptionDate: "2026-11-28",
        customerId: customer.id,
        physicianId: doctorComplete.id,
        priceEmbalase: "0",
        items: [
          {
            productId: psychProd.id,
            packagingUnitId: psychProd.packagingUnits[0].id,
            qty: "2",
          },
        ],
        concoctions: [
          {
            templateId: tplId,
            name: `Puyer Smoke ${ts}`,
            qty: "1",
            packagingUnitLabel: "Bungkus",
            components: [
              { productId: pcm.id, packagingUnitId: stripUnit.id, qty: "1" },
            ],
          },
        ],
      }),
    });
    assert(rxCreate.status === 201, `Create Rx status ${rxCreate.status}`);
    rxId = rxCreate.body.data.id;
    assert(rxCreate.body.data.handlingStatus === "OPEN", "Expected OPEN status");
    // 2 * 4000 + 1 * 2500 = 10500.00
    assert(rxCreate.body.data.grandTotal === "10500.00", `Expected 10500.00, got ${rxCreate.body.data.grandTotal}`);

    const psychLotBeforeCheckout = await prisma.stockLot.findUniqueOrThrow({
      where: { id: psychLot.id },
    });
    assert(psychLotBeforeCheckout.qtyRemaining.eq(10), "OPEN Rx must not deduct stock");

    // 4. Checkout resep di Kasir POS + header embalase 1000 -> total 11500.00, stok terpotong
    const saleRes = await api<{
      data: {
        id: string;
        grandTotal: string;
        mutations: { mutationType: string }[];
      };
    }>("/api/selling", {
      method: "POST",
      body: JSON.stringify({
        items: [],
        prescriptionIds: [rxId],
        priceEmbalase: "1000.00",
        payments: [{ channelId: "PETTYCASH", label: "Uang Tunai", amount: "12000" }],
      }),
    });
    assert(saleRes.status === 201, `Rx checkout status ${saleRes.status}`);
    saleId = saleRes.body.data.id;
    assert(saleRes.body.data.grandTotal === "11500.00", `Expected 11500.00, got ${saleRes.body.data.grandTotal}`);
    assert(
      saleRes.body.data.mutations.every((m) => m.mutationType === "PRESCRIPTION_OUT"),
      "Expected PRESCRIPTION_OUT mutations",
    );

    // 5. Anti-double-redeem: checkout resep yang sama lagi -> 409 PRESCRIPTION_ALREADY_REDEEMED
    const doubleRedeem = await api<{ error: { code: string } }>("/api/selling", {
      method: "POST",
      body: JSON.stringify({
        items: [],
        prescriptionIds: [rxId],
        payments: [{ channelId: "PETTYCASH", label: "Uang Tunai", amount: "12000" }],
      }),
    });
    assert(
      doubleRedeem.status === 409 &&
        doubleRedeem.body.error.code === "PRESCRIPTION_ALREADY_REDEEMED",
      `Expected 409 PRESCRIPTION_ALREADY_REDEEMED, got ${doubleRedeem.status}`,
    );

    // 6. Cek Laporan SIPNAP memuat mutasi Psikotropika lengkap dengan dokter & pasien
    const sipnapRes = await api<{
      data: { productName: string; physicianSip: string | null }[];
    }>("/api/reports/sipnap?from=2026-11-01&to=2026-11-30");
    assert(sipnapRes.status === 200, "SIPNAP report status 200");
    const matchedSipnap = sipnapRes.body.data.find(
      (r) => r.productName === psychProd.name,
    );
    assert(
      matchedSipnap && matchedSipnap.physicianSip === `SIP-OK-${ts}`,
      "SIPNAP report must include physician SIP",
    );

    // 7. Void transaksi -> stok kembali dan status resep kembali OPEN
    const voidRes = await api<{ data: { isVoided: boolean } }>(
      `/api/selling/${saleId}/void`,
      {
        method: "POST",
        body: JSON.stringify({ voidedNotes: "Smoke test void resep" }),
      },
    );
    assert(voidRes.status === 200 && voidRes.body.data.isVoided, "Expected void 200");

    const rxAfterVoid = await prisma.prescription.findUniqueOrThrow({
      where: { id: rxId },
    });
    assert(
      rxAfterVoid.handlingStatus === "OPEN",
      `Expected Rx status restored to OPEN, got ${rxAfterVoid.handlingStatus}`,
    );

    console.log("Smoke test Tahap 4 LULUS:", {
      rxTotal: rxCreate.body.data.grandTotal,
      checkoutGrandTotal: saleRes.body.data.grandTotal,
      sipnapVerified: matchedSipnap?.physicianSip,
      rxStatusAfterVoid: rxAfterVoid.handlingStatus,
    });
  } finally {
    if (saleId) {
      await prisma.stockMutation.deleteMany({ where: { saleInvoiceId: saleId } });
      await prisma.saleInvoice.delete({ where: { id: saleId } });
    }
    if (rxId) {
      await prisma.prescription.delete({ where: { id: rxId } });
    }
    if (tplId) {
      await prisma.concoctionTemplate.delete({ where: { id: tplId } });
    }
    await prisma.stockLot.deleteMany({ where: { productId: psychProd.id } });
    await prisma.product.delete({ where: { id: psychProd.id } });
    await prisma.contact.deleteMany({
      where: { id: { in: [customer.id, doctorIncomplete.id, doctorComplete.id] } },
    });
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
