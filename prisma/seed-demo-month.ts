import "dotenv/config";
import {
  ApotekRole,
  AuditAction,
  CashAccountType,
  CashTransactionCategory,
  CashTransactionType,
  ContactType,
  DiscountType,
  DrugClassification,
  LedgerReferenceType,
  LostSaleReason,
  PaymentChannelId,
  PaymentMethod,
  PrescriptionFileHandlingStatus,
  PrescriptionHandlingStatus,
  PriceChannel,
  PriceSellType,
  Prisma,
  PrismaClient,
  PurchaseInvoiceStatus,
  PurchaseOrderStatus,
  PurchaseOrderType,
  ReturnSettlementType,
  Sex,
  StockAdjustmentReason,
  StockMutationType,
  StockOpnameStatus,
  StockTransferStatus,
  TaxType,
} from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";

const prisma = new PrismaClient();
const D = (v: string | number | Prisma.Decimal) => new Prisma.Decimal(v);

function daysAgo(days: number, hour = 10, minute = 0): Date {
  const now = new Date();
  const d = new Date(now.getTime() - days * 86_400_000);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function daysFromNow(days: number): Date {
  const now = new Date();
  const d = new Date(now.getTime() + days * 86_400_000);
  d.setHours(0, 0, 0, 0);
  return d;
}

function redactDatabaseUrl(rawUrl: string | undefined): string {
  if (!rawUrl) return "(DATABASE_URL tidak disetel)";
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.protocol}//${parsed.hostname}:${parsed.port || "5432"}${parsed.pathname}`;
  } catch {
    return "(DATABASE_URL kustom)";
  }
}

type SimProductDef = {
  sku: string;
  barcode: string;
  nie: string;
  name: string;
  manufacturer: string;
  sediaan: string;
  zatAktif: string;
  drugClassification: DrugClassification;
  isPrescriptionRequired: boolean;
  rackKey: "bebas" | "keras" | "psiko" | "sirup" | "alkes";
  taxKey: "ppn" | "none";
  categoryNames: string[];
  priceBuyRef: string; // harga beli satuan dasar (HNA dasar)
  priceHet: string; // HET satuan dasar
  sellPriceBase: string;
  sellPriceBox?: string;
  packBoxLabel?: string;
  packBoxQty?: number;
  baseUnitCode: string;
  baseUnitLabel: string;
  stockMinimum: number;
  stockMaximum: number;
  statusTag?: "normal" | "low" | "empty";
};

const SIM_PRODUCTS: SimProductDef[] = [
  {
    sku: "OBT-PCM-500",
    barcode: "8991234560011",
    nie: "DBL8512300110A1",
    name: "Paracetamol 500mg",
    manufacturer: "AFI Farma",
    sediaan: "Tablet 500mg",
    zatAktif: "Paracetamol",
    drugClassification: DrugClassification.BIASA,
    isPrescriptionRequired: false,
    rackKey: "bebas",
    taxKey: "ppn",
    categoryNames: ["Analgesik & Antipiretik"],
    priceBuyRef: "3200.00",
    priceHet: "5500.00",
    sellPriceBase: "4800.00",
    sellPriceBox: "45000.00",
    packBoxLabel: "Box",
    packBoxQty: 10,
    baseUnitCode: "key_strip",
    baseUnitLabel: "Strip",
    stockMinimum: 12,
    stockMaximum: 120,
  },
  {
    sku: "OBT-AMX-500",
    barcode: "8991234560028",
    nie: "DKL9504501204A1",
    name: "Amoxicillin 500mg",
    manufacturer: "Kimia Farma",
    sediaan: "Kaplet 500mg",
    zatAktif: "Amoxicillin Trihydrate",
    drugClassification: DrugClassification.KERAS,
    isPrescriptionRequired: true,
    rackKey: "keras",
    taxKey: "ppn",
    categoryNames: ["Antibiotik"],
    priceBuyRef: "6200.00",
    priceHet: "10500.00",
    sellPriceBase: "9000.00",
    sellPriceBox: "84000.00",
    packBoxLabel: "Box",
    packBoxQty: 10,
    baseUnitCode: "key_strip",
    baseUnitLabel: "Strip",
    stockMinimum: 10,
    stockMaximum: 100,
  },
  {
    sku: "SIM-OBT-IBU400",
    barcode: "8991234560101",
    nie: "DBL9905012310A1",
    name: "Ibuprofen 400mg",
    manufacturer: "Dexa Medica",
    sediaan: "Tablet Salut Selaput",
    zatAktif: "Ibuprofen",
    drugClassification: DrugClassification.BEBAS_TERBATAS,
    isPrescriptionRequired: false,
    rackKey: "bebas",
    taxKey: "ppn",
    categoryNames: ["Analgesik & Antipiretik"],
    priceBuyRef: "4500.00",
    priceHet: "7500.00",
    sellPriceBase: "6800.00",
    sellPriceBox: "63000.00",
    packBoxLabel: "Box",
    packBoxQty: 10,
    baseUnitCode: "key_strip",
    baseUnitLabel: "Strip",
    stockMinimum: 10,
    stockMaximum: 80,
  },
  {
    sku: "SIM-OBT-CEF500",
    barcode: "8991234560102",
    nie: "DKL0505039801A1",
    name: "Cefixime 100mg Kapsul",
    manufacturer: "Dexa Medica",
    sediaan: "Kapsul 100mg",
    zatAktif: "Cefixime Trihydrate",
    drugClassification: DrugClassification.KERAS,
    isPrescriptionRequired: true,
    rackKey: "keras",
    taxKey: "ppn",
    categoryNames: ["Antibiotik"],
    priceBuyRef: "18500.00",
    priceHet: "28000.00",
    sellPriceBase: "24500.00",
    sellPriceBox: "118000.00",
    packBoxLabel: "Box",
    packBoxQty: 5,
    baseUnitCode: "key_strip",
    baseUnitLabel: "Strip",
    stockMinimum: 8,
    stockMaximum: 50,
    statusTag: "low",
  },
  {
    sku: "SIM-OBT-AZT500",
    barcode: "8991234560103",
    nie: "DKL1002344109A1",
    name: "Azithromycin 500mg",
    manufacturer: "Phapros",
    sediaan: "Kaplet Salut 500mg",
    zatAktif: "Azithromycin Dihydrate",
    drugClassification: DrugClassification.KERAS,
    isPrescriptionRequired: true,
    rackKey: "keras",
    taxKey: "ppn",
    categoryNames: ["Antibiotik"],
    priceBuyRef: "24000.00",
    priceHet: "36000.00",
    sellPriceBase: "32000.00",
    sellPriceBox: "92000.00",
    packBoxLabel: "Box",
    packBoxQty: 3,
    baseUnitCode: "key_strip",
    baseUnitLabel: "Strip",
    stockMinimum: 6,
    stockMaximum: 40,
  },
  {
    sku: "SIM-OBT-OMP20",
    barcode: "8991234560104",
    nie: "DKL0311634103A1",
    name: "Omeprazole 20mg",
    manufacturer: "Kalbe Farma",
    sediaan: "Kapsul Lepas Tunda",
    zatAktif: "Omeprazole",
    drugClassification: DrugClassification.KERAS,
    isPrescriptionRequired: true,
    rackKey: "keras",
    taxKey: "ppn",
    categoryNames: ["Lambung & Pencernaan"],
    priceBuyRef: "6800.00",
    priceHet: "11500.00",
    sellPriceBase: "10000.00",
    sellPriceBox: "94000.00",
    packBoxLabel: "Box",
    packBoxQty: 10,
    baseUnitCode: "key_strip",
    baseUnitLabel: "Strip",
    stockMinimum: 10,
    stockMaximum: 90,
  },
  {
    sku: "SIM-OBT-ANTSYR",
    barcode: "8991234560105",
    nie: "DBL7811604433A1",
    name: "Antasida Doen Suspensi 60ml",
    manufacturer: "Erela",
    sediaan: "Botol Suspensi 60ml",
    zatAktif: "Al(OH)3 + Mg(OH)2",
    drugClassification: DrugClassification.BIASA,
    isPrescriptionRequired: false,
    rackKey: "sirup",
    taxKey: "ppn",
    categoryNames: ["Lambung & Pencernaan"],
    priceBuyRef: "6500.00",
    priceHet: "11000.00",
    sellPriceBase: "9500.00",
    sellPriceBox: "108000.00",
    packBoxLabel: "Box",
    packBoxQty: 12,
    baseUnitCode: "key_botol",
    baseUnitLabel: "Botol",
    stockMinimum: 8,
    stockMaximum: 60,
  },
  {
    sku: "SIM-OBT-CTZ10",
    barcode: "8991234560106",
    nie: "DTL0417621210A1",
    name: "Cetirizine 10mg",
    manufacturer: "Novell Pharma",
    sediaan: "Tablet 10mg",
    zatAktif: "Cetirizine HCl",
    drugClassification: DrugClassification.BEBAS_TERBATAS,
    isPrescriptionRequired: false,
    rackKey: "bebas",
    taxKey: "ppn",
    categoryNames: ["Alergi & Pernapasan"],
    priceBuyRef: "3600.00",
    priceHet: "6500.00",
    sellPriceBase: "5500.00",
    sellPriceBox: "52000.00",
    packBoxLabel: "Box",
    packBoxQty: 10,
    baseUnitCode: "key_strip",
    baseUnitLabel: "Strip",
    stockMinimum: 10,
    stockMaximum: 100,
  },
  {
    sku: "SIM-OBT-OBHSYR",
    barcode: "8991234560107",
    nie: "DTL7204116137A1",
    name: "OBH Combi Batuk Plus Flu 100ml",
    manufacturer: "Combiphar",
    sediaan: "Sirup 100ml",
    zatAktif: "Succus Liquiritiae, Paracetamol, Ephedrine",
    drugClassification: DrugClassification.BEBAS_TERBATAS,
    isPrescriptionRequired: false,
    rackKey: "sirup",
    taxKey: "ppn",
    categoryNames: ["Alergi & Pernapasan"],
    priceBuyRef: "14500.00",
    priceHet: "22500.00",
    sellPriceBase: "19800.00",
    sellPriceBox: "228000.00",
    packBoxLabel: "Box",
    packBoxQty: 12,
    baseUnitCode: "key_botol",
    baseUnitLabel: "Botol",
    stockMinimum: 6,
    stockMaximum: 48,
    statusTag: "low",
  },
  {
    sku: "SIM-OBT-SLB4",
    barcode: "8991234560108",
    nie: "DKL9307103410A1",
    name: "Salbutamol 4mg",
    manufacturer: "Phapros",
    sediaan: "Tablet 4mg",
    zatAktif: "Salbutamol Sulfate",
    drugClassification: DrugClassification.KERAS,
    isPrescriptionRequired: true,
    rackKey: "keras",
    taxKey: "ppn",
    categoryNames: ["Alergi & Pernapasan"],
    priceBuyRef: "2900.00",
    priceHet: "5000.00",
    sellPriceBase: "4500.00",
    sellPriceBox: "42000.00",
    packBoxLabel: "Box",
    packBoxQty: 10,
    baseUnitCode: "key_strip",
    baseUnitLabel: "Strip",
    stockMinimum: 8,
    stockMaximum: 70,
  },
  {
    sku: "SIM-OBT-AML10",
    barcode: "8991234560109",
    nie: "DKL0705042310A1",
    name: "Amlodipine 10mg",
    manufacturer: "Hexpharm Jaya",
    sediaan: "Tablet 10mg",
    zatAktif: "Amlodipine Besylate",
    drugClassification: DrugClassification.KERAS,
    isPrescriptionRequired: true,
    rackKey: "keras",
    taxKey: "ppn",
    categoryNames: ["Kardiovaskular & Hipertensi"],
    priceBuyRef: "4200.00",
    priceHet: "7500.00",
    sellPriceBase: "6500.00",
    sellPriceBox: "61000.00",
    packBoxLabel: "Box",
    packBoxQty: 10,
    baseUnitCode: "key_strip",
    baseUnitLabel: "Strip",
    stockMinimum: 12,
    stockMaximum: 120,
  },
  {
    sku: "SIM-OBT-SIM20",
    barcode: "8991234560110",
    nie: "DKL0808515017A1",
    name: "Simvastatin 20mg",
    manufacturer: "Kimia Farma",
    sediaan: "Kaplet Salut 20mg",
    zatAktif: "Simvastatin",
    drugClassification: DrugClassification.KERAS,
    isPrescriptionRequired: true,
    rackKey: "keras",
    taxKey: "ppn",
    categoryNames: ["Kardiovaskular & Hipertensi"],
    priceBuyRef: "5400.00",
    priceHet: "9500.00",
    sellPriceBase: "8500.00",
    sellPriceBox: "80000.00",
    packBoxLabel: "Box",
    packBoxQty: 10,
    baseUnitCode: "key_strip",
    baseUnitLabel: "Strip",
    stockMinimum: 8,
    stockMaximum: 80,
  },
  {
    sku: "SIM-OBT-MET500",
    barcode: "8991234560111",
    nie: "DKL0208505117A1",
    name: "Metformin 500mg",
    manufacturer: "Hexpharm Jaya",
    sediaan: "Tablet 500mg",
    zatAktif: "Metformin HCl",
    drugClassification: DrugClassification.KERAS,
    isPrescriptionRequired: true,
    rackKey: "keras",
    taxKey: "ppn",
    categoryNames: ["Diabetes & Metabolik"],
    priceBuyRef: "3800.00",
    priceHet: "6500.00",
    sellPriceBase: "5800.00",
    sellPriceBox: "54000.00",
    packBoxLabel: "Box",
    packBoxQty: 10,
    baseUnitCode: "key_strip",
    baseUnitLabel: "Strip",
    stockMinimum: 10,
    stockMaximum: 100,
  },
  {
    sku: "SIM-OBT-VITC500",
    barcode: "8991234560112",
    nie: "SD021501411",
    name: "Vitamin C 500mg + Zinc",
    manufacturer: "Kalbe Farma",
    sediaan: "Kaplet Salut",
    zatAktif: "Ascorbic Acid 500mg + Zinc",
    drugClassification: DrugClassification.BIASA,
    isPrescriptionRequired: false,
    rackKey: "bebas",
    taxKey: "ppn",
    categoryNames: ["Vitamin & Suplemen"],
    priceBuyRef: "11000.00",
    priceHet: "18000.00",
    sellPriceBase: "15500.00",
    sellPriceBox: "148000.00",
    packBoxLabel: "Box",
    packBoxQty: 10,
    baseUnitCode: "key_strip",
    baseUnitLabel: "Strip",
    stockMinimum: 10,
    stockMaximum: 90,
  },
  {
    sku: "SIM-OBT-NEURO",
    barcode: "8991234560113",
    nie: "DBL7215806416A1",
    name: "Vitamin B Complex B1-B6-B12",
    manufacturer: "Merck Indonesia",
    sediaan: "Tablet Salut Gula",
    zatAktif: "Thiamine, Pyridoxine, Cyanocobalamin",
    drugClassification: DrugClassification.BIASA,
    isPrescriptionRequired: false,
    rackKey: "bebas",
    taxKey: "ppn",
    categoryNames: ["Vitamin & Suplemen"],
    priceBuyRef: "16500.00",
    priceHet: "26000.00",
    sellPriceBase: "23500.00",
    sellPriceBox: "225000.00",
    packBoxLabel: "Box",
    packBoxQty: 10,
    baseUnitCode: "key_strip",
    baseUnitLabel: "Strip",
    stockMinimum: 8,
    stockMaximum: 60,
  },
  {
    sku: "SIM-OBT-HYDROC",
    barcode: "8991234560114",
    nie: "DKL7611604929A1",
    name: "Hydrocortisone Krim 2.5% 5g",
    manufacturer: "Kalbe Farma",
    sediaan: "Krim Topikal 5g",
    zatAktif: "Hydrocortisone Acetate",
    drugClassification: DrugClassification.KERAS,
    isPrescriptionRequired: true,
    rackKey: "keras",
    taxKey: "ppn",
    categoryNames: ["Dermatologi & Topikal"],
    priceBuyRef: "7500.00",
    priceHet: "13000.00",
    sellPriceBase: "11500.00",
    sellPriceBox: "264000.00",
    packBoxLabel: "Box",
    packBoxQty: 24,
    baseUnitCode: "key_tube",
    baseUnitLabel: "Tube",
    stockMinimum: 6,
    stockMaximum: 48,
    statusTag: "low",
  },
  {
    sku: "SIM-OBT-BETA",
    barcode: "8991234560115",
    nie: "PKD20501910035",
    name: "Povidone Iodine Antiseptik 60ml",
    manufacturer: "Mahakam Beta Farma",
    sediaan: "Larutan Antiseptik 60ml",
    zatAktif: "Povidone Iodine 10%",
    drugClassification: DrugClassification.BIASA,
    isPrescriptionRequired: false,
    rackKey: "sirup",
    taxKey: "ppn",
    categoryNames: ["Dermatologi & Topikal", "Alat Kesehatan & P3K"],
    priceBuyRef: "19500.00",
    priceHet: "31000.00",
    sellPriceBase: "27500.00",
    baseUnitCode: "key_botol",
    baseUnitLabel: "Botol",
    stockMinimum: 6,
    stockMaximum: 40,
  },
  {
    sku: "SIM-OBT-ALPRA05",
    barcode: "8991234560116",
    nie: "DPL0905044210A1",
    name: "Alprazolam 0.5mg",
    manufacturer: "Dexa Medica",
    sediaan: "Tablet 0.5mg",
    zatAktif: "Alprazolam",
    drugClassification: DrugClassification.PSIKOTROPIKA,
    isPrescriptionRequired: true,
    rackKey: "psiko",
    taxKey: "ppn",
    categoryNames: ["Psikotropika & Saraf"],
    priceBuyRef: "19000.00",
    priceHet: "32000.00",
    sellPriceBase: "28500.00",
    sellPriceBox: "275000.00",
    packBoxLabel: "Box",
    packBoxQty: 10,
    baseUnitCode: "key_strip",
    baseUnitLabel: "Strip",
    stockMinimum: 5,
    stockMaximum: 30,
  },
  {
    sku: "SIM-OBT-COD10",
    barcode: "8991234560117",
    nie: "GNL7612405510A1",
    name: "Codeine HCl 10mg",
    manufacturer: "Kimia Farma",
    sediaan: "Tablet 10mg",
    zatAktif: "Codeine Phosphate",
    drugClassification: DrugClassification.NARKOTIKA,
    isPrescriptionRequired: true,
    rackKey: "psiko",
    taxKey: "none",
    categoryNames: ["Psikotropika & Saraf"],
    priceBuyRef: "24500.00",
    priceHet: "40000.00",
    sellPriceBase: "36000.00",
    sellPriceBox: "348000.00",
    packBoxLabel: "Box",
    packBoxQty: 10,
    baseUnitCode: "key_strip",
    baseUnitLabel: "Strip",
    stockMinimum: 4,
    stockMaximum: 24,
  },
  {
    sku: "SIM-ALK-MASK",
    barcode: "8991234560118",
    nie: "AKD21603120118",
    name: "Masker Medis 3-Ply Earloop",
    manufacturer: "OneMed",
    sediaan: "Box 50 Pcs",
    zatAktif: "Non-Woven Meltblown",
    drugClassification: DrugClassification.ALKES,
    isPrescriptionRequired: false,
    rackKey: "alkes",
    taxKey: "ppn",
    categoryNames: ["Alat Kesehatan & P3K"],
    priceBuyRef: "18000.00",
    priceHet: "30000.00",
    sellPriceBase: "26000.00",
    baseUnitCode: "key_box",
    baseUnitLabel: "Box",
    stockMinimum: 6,
    stockMaximum: 60,
  },
  {
    sku: "SIM-ALK-GLOVES",
    barcode: "8991234560119",
    nie: "AKL10903020119",
    name: "Sarung Tangan Nitril M",
    manufacturer: "OneMed",
    sediaan: "Box 100 Pcs",
    zatAktif: "Nitrile Powder Free",
    drugClassification: DrugClassification.ALKES,
    isPrescriptionRequired: false,
    rackKey: "alkes",
    taxKey: "ppn",
    categoryNames: ["Alat Kesehatan & P3K"],
    priceBuyRef: "48000.00",
    priceHet: "72000.00",
    sellPriceBase: "65000.00",
    baseUnitCode: "key_box",
    baseUnitLabel: "Box",
    stockMinimum: 5,
    stockMaximum: 40,
    statusTag: "empty",
  },
  {
    sku: "SIM-ALK-STICK",
    barcode: "8991234560120",
    nie: "AKL20101025120",
    name: "Strip Tes Gula Darah 25's",
    manufacturer: "EasyTouch",
    sediaan: "Tabung 25 Strip",
    zatAktif: "Glucose Oxidase Biosensor",
    drugClassification: DrugClassification.ALKES,
    isPrescriptionRequired: false,
    rackKey: "alkes",
    taxKey: "ppn",
    categoryNames: ["Alat Kesehatan & P3K", "Diabetes & Metabolik"],
    priceBuyRef: "62000.00",
    priceHet: "95000.00",
    sellPriceBase: "85000.00",
    baseUnitCode: "key_box",
    baseUnitLabel: "Box",
    stockMinimum: 4,
    stockMaximum: 30,
    statusTag: "empty",
  },
];

async function cleanupPreviousSimulation(
  tx: Prisma.TransactionClient,
  apotekId: string,
) {
  // Hapus transaksi simulasi (berawalan SIM- atau kode -SIM-) dalam urutan aman terhadap FK
  await tx.auditLog.deleteMany({
    where: { apotekId, summary: { startsWith: "[SIM]" } },
  });
  await tx.voucherRedemption.deleteMany({
    where: {
      apotekId,
      saleInvoice: { sysInvoiceCode: { startsWith: "SIN-SIM-" } },
    },
  });
  await tx.cashTransaction.deleteMany({
    where: { apotekId, code: { startsWith: "KAS-SIM-" } },
  });
  await tx.payablePayment.deleteMany({
    where: { apotekId, code: { startsWith: "PAY-SIM-" } },
  });
  await tx.receivablePayment.deleteMany({
    where: { apotekId, code: { startsWith: "RCV-SIM-" } },
  });
  await tx.saleReturn.deleteMany({
    where: { apotekId, code: { startsWith: "SR-SIM-" } },
  });
  await tx.purchaseReturn.deleteMany({
    where: { apotekId, code: { startsWith: "PR-SIM-" } },
  });
  await tx.expiredDisposal.deleteMany({
    where: { apotekId, code: { startsWith: "DSP-SIM-" } },
  });
  await tx.stockOpname.deleteMany({
    where: { apotekId, code: { startsWith: "OPN-SIM-" } },
  });
  await tx.stockAdjustment.deleteMany({
    where: { apotekId, code: { startsWith: "ADJ-SIM-" } },
  });
  await tx.stockTransfer.deleteMany({
    where: { apotekId, code: { startsWith: "TRF-SIM-" } },
  });
  await tx.heldSaleCart.deleteMany({
    where: { apotekId, code: { startsWith: "HLD-SIM-" } },
  });
  await tx.lostSale.deleteMany({
    where: { apotekId, code: { startsWith: "LS-SIM-" } },
  });

  // Hapus StockMutation milik simulasi
  await tx.stockMutation.deleteMany({
    where: {
      apotekId,
      OR: [
        { notes: { contains: "[SIM]" } },
        { saleInvoice: { sysInvoiceCode: { startsWith: "SIN-SIM-" } } },
        { purchaseInvoice: { invoiceCode: { startsWith: "PIN-SIM-" } } },
      ],
    },
  });

  await tx.saleInvoice.deleteMany({
    where: { apotekId, sysInvoiceCode: { startsWith: "SIN-SIM-" } },
  });
  await tx.prescription.deleteMany({
    where: { apotekId, prescriptionCode: { startsWith: "RX-SIM-" } },
  });
  await tx.prescriptionFile.deleteMany({
    where: { apotekId, prescriptionCode: { startsWith: "RXF-SIM-" } },
  });
  await tx.concoctionTemplate.deleteMany({
    where: { apotekId, name: { startsWith: "Racikan SIM -" } },
  });

  // Hapus StockLot simulasi
  await tx.stockLot.deleteMany({
    where: {
      apotekId,
      OR: [
        { batchCode: { startsWith: "SIM-" } },
        { ownerId: "SIM" },
      ],
    },
  });

  await tx.purchaseInvoice.deleteMany({
    where: { apotekId, invoiceCode: { startsWith: "PIN-SIM-" } },
  });
  await tx.purchaseOrder.deleteMany({
    where: { apotekId, poCode: { startsWith: "PO-SIM-" } },
  });
  await tx.cashierSession.deleteMany({
    where: { apotekId, code: { startsWith: "SIM-SHIFT-" } },
  });
  await tx.productPromoDiscount.deleteMany({
    where: { apotekId, code: { startsWith: "PRM-SIM-" } },
  });
  await tx.productBundle.deleteMany({
    where: { apotekId, code: { startsWith: "BND-SIM-" } },
  });
  await tx.voucher.deleteMany({
    where: { apotekId, code: { startsWith: "VCR-SIM-" } },
  });
  await tx.priceBuyHistory.deleteMany({
    where: {
      product: { apotekId },
      supplier: { notes: "[SIM]" },
    },
  });
}

async function main() {
  const dbDisplay = redactDatabaseUrl(process.env.DATABASE_URL);
  console.log(`Target DATABASE_URL: ${dbDisplay}`);

  if (
    process.env.NODE_ENV === "production" &&
    !process.argv.includes("--allow-prod")
  ) {
    throw new Error(
      "Menolak menjalankan simulasi pada NODE_ENV=production tanpa flag --allow-prod.",
    );
  }

  const summary = await prisma.$transaction(
    async (tx) => {
      // 1. Apotek & Profil Dasar
      const apotek = await tx.apotek.upsert({
        where: { code: "APT-001" },
        update: { name: "Apotek Utama", timezone: "+07:00" },
        create: { code: "APT-001", name: "Apotek Utama", timezone: "+07:00" },
      });

      await tx.apotekProfile.upsert({
        where: { apotekId: apotek.id },
        update: {},
        create: {
          apotekId: apotek.id,
          phone: "021-5550101",
          email: "apotek.utama@contoh.id",
          address: "Jl. Kesehatan Raya No. 10, Kebayoran Baru",
          province: "DKI Jakarta",
          regency: "Jakarta Selatan",
          operatingHours: "Senin - Minggu, 08:00 - 21:00 WIB",
          apjName: "apt. Nugrah Ramadhani, S.Farm",
          apjSipaNumber: "SIPA-1992/APT-001/2026",
          siaNumber: "SIA-001/APT-JKT/2026",
          saleCodePrefix: "SIN",
          purchaseCodePrefix: "PIN",
          receiptHeader: "APOTEK UTAMA\nJl. Kesehatan Raya No. 10, Jakarta Selatan",
          receiptFooter:
            "Terima kasih. Semoga lekas sembuh.\nObat yang sudah dibeli tidak dapat ditukar kecuali kesalahan penyerahan.",
          receiptPaperSize: "80mm",
          etiquetteFooter: "Diminum sesuai petunjuk dokter / apoteker.",
        },
      });

      // Bersihkan sisa simulasi terdahulu agar idempoten
      await cleanupPreviousSimulation(tx, apotek.id);

      // Pastikan user demo ada (tanpa mengubah akun & session eksisting)
      const defaultPwHash = hashPassword("Apotek123!");
      const adminUser = await tx.user.upsert({
        where: { email: "admin@apotek.local" },
        update: {},
        create: {
          email: "admin@apotek.local",
          fullName: "Pemilik & Admin Platform",
          passwordHash: defaultPwHash,
          isPlatformAdmin: true,
          isActive: true,
        },
      });
      await tx.apotekMembership.upsert({
        where: {
          userId_apotekId: { userId: adminUser.id, apotekId: apotek.id },
        },
        update: { role: ApotekRole.OWNER, isActive: true },
        create: {
          userId: adminUser.id,
          apotekId: apotek.id,
          role: ApotekRole.OWNER,
          isActive: true,
        },
      });

      const apotekerUser = await tx.user.upsert({
        where: { email: "apoteker@apotek.local" },
        update: {},
        create: {
          email: "apoteker@apotek.local",
          fullName: "Apoteker Penanggung Jawab",
          passwordHash: defaultPwHash,
          isPlatformAdmin: false,
          isActive: true,
        },
      });
      await tx.apotekMembership.upsert({
        where: {
          userId_apotekId: { userId: apotekerUser.id, apotekId: apotek.id },
        },
        update: { role: ApotekRole.APOTEKER, isActive: true },
        create: {
          userId: apotekerUser.id,
          apotekId: apotek.id,
          role: ApotekRole.APOTEKER,
          isActive: true,
        },
      });

      const kasirUser = await tx.user.upsert({
        where: { email: "kasir@apotek.local" },
        update: {},
        create: {
          email: "kasir@apotek.local",
          fullName: "Staf Kasir Shift",
          passwordHash: defaultPwHash,
          isPlatformAdmin: false,
          isActive: true,
        },
      });
      await tx.apotekMembership.upsert({
        where: {
          userId_apotekId: { userId: kasirUser.id, apotekId: apotek.id },
        },
        update: { role: ApotekRole.KASIR, isActive: true },
        create: {
          userId: kasirUser.id,
          apotekId: apotek.id,
          role: ApotekRole.KASIR,
          isActive: true,
        },
      });

      // 2. Satuan, Kategori Pelanggan, Gudang, Rak, Pajak, Kategori Produk
      const unitList = [
        { code: "key_strip", label: "Strip" },
        { code: "key_box", label: "Box" },
        { code: "key_tablet", label: "Tablet" },
        { code: "key_kapsul", label: "Kapsul" },
        { code: "key_kaplet", label: "Kaplet" },
        { code: "key_botol", label: "Botol" },
        { code: "key_tube", label: "Tube" },
        { code: "key_sachet", label: "Sachet" },
        { code: "key_pcs", label: "Pcs" },
        { code: "key_vial", label: "Vial" },
      ];
      for (const u of unitList) {
        await tx.unitCatalog.upsert({
          where: { apotekId_code: { apotekId: apotek.id, code: u.code } },
          update: { label: u.label, isActive: true },
          create: {
            apotekId: apotek.id,
            code: u.code,
            label: u.label,
            isActive: true,
          },
        });
      }

      const custCats = [
        { code: "UMUM", name: "Pasien Umum", pct: "0.00" },
        { code: "MEMBER", name: "Member Apotek", pct: "5.00" },
        { code: "VIP", name: "Member VIP", pct: "10.00" },
        { code: "KLINIK", name: "Klinik Rekanan", pct: "12.00" },
      ];
      for (const cc of custCats) {
        await tx.customerCategory.upsert({
          where: { apotekId_code: { apotekId: apotek.id, code: cc.code } },
          update: {
            name: cc.name,
            defaultDiscountPercent: D(cc.pct),
            isActive: true,
          },
          create: {
            apotekId: apotek.id,
            code: cc.code,
            name: cc.name,
            defaultDiscountPercent: D(cc.pct),
            isActive: true,
          },
        });
      }

      const warehouseMain = await tx.warehouse.upsert({
        where: {
          apotekId_name: { apotekId: apotek.id, name: "Gudang Utama" },
        },
        update: { code: "GDG-UTAMA", isDefault: true, isActive: true },
        create: {
          apotekId: apotek.id,
          code: "GDG-UTAMA",
          name: "Gudang Utama",
          isDefault: true,
          isActive: true,
        },
      });

      const warehouseDisplay = await tx.warehouse.upsert({
        where: {
          apotekId_name: { apotekId: apotek.id, name: "Etalase Depan" },
        },
        update: { code: "GDG-ETALASE", isActive: true },
        create: {
          apotekId: apotek.id,
          code: "GDG-ETALASE",
          name: "Etalase Depan",
          isDefault: false,
          isActive: true,
        },
      });

      const rackDefs = [
        { key: "bebas", code: "rak_obat_bebas", name: "Rak Obat Bebas" },
        { key: "keras", code: "rak_obat_keras", name: "Rak Obat Keras" },
        { key: "psiko", code: "rak_psikotropika", name: "Lemari Narkotika & Psikotropika" },
        { key: "sirup", code: "rak_sirup_anak", name: "Rak Sirup & Topikal" },
        { key: "alkes", code: "rak_alkes", name: "Rak Alat Kesehatan" },
      ] as const;

      const rackMap = new Map<string, string>();
      for (const r of rackDefs) {
        const rack = await tx.rackLocation.upsert({
          where: {
            warehouseId_code: { warehouseId: warehouseMain.id, code: r.code },
          },
          update: { name: r.name },
          create: {
            warehouseId: warehouseMain.id,
            code: r.code,
            name: r.name,
          },
        });
        rackMap.set(r.key, rack.id);
      }

      const taxPpn = await tx.tax.upsert({
        where: { apotekId_code: { apotekId: apotek.id, code: "ppn" } },
        update: { label: "PPN 11%", percentage: D("11.00"), isActive: true, deletedAt: null },
        create: {
          apotekId: apotek.id,
          code: "ppn",
          label: "PPN 11%",
          percentage: D("11.00"),
          accountPathForSales: "liability/smooth-liability/tax-payable/tax-payable-ppn",
          accountPathForPurchase: "liability/smooth-liability/tax-payable/tax-payable-ppn",
          isActive: true,
        },
      });

      const taxNone = await tx.tax.upsert({
        where: { apotekId_code: { apotekId: apotek.id, code: "none" } },
        update: { label: "Tanpa Pajak 0%", percentage: D("0.00"), isActive: true, deletedAt: null },
        create: {
          apotekId: apotek.id,
          code: "none",
          label: "Tanpa Pajak 0%",
          percentage: D("0.00"),
          isActive: true,
        },
      });

      const categoryNames = [
        "Analgesik & Antipiretik",
        "Antibiotik",
        "Lambung & Pencernaan",
        "Alergi & Pernapasan",
        "Kardiovaskular & Hipertensi",
        "Diabetes & Metabolik",
        "Vitamin & Suplemen",
        "Dermatologi & Topikal",
        "Psikotropika & Saraf",
        "Alat Kesehatan & P3K",
      ];
      const categoryMap = new Map<string, string>();
      for (const name of categoryNames) {
        const cat = await tx.category.upsert({
          where: { apotekId_name: { apotekId: apotek.id, name } },
          update: {},
          create: { apotekId: apotek.id, name },
        });
        categoryMap.set(name, cat.id);
      }

      // 3. Akun Kas & Metode Pembayaran
      const cashAccountsData = [
        {
          code: "KAS-KASIR",
          name: "Laci Kasir Tunai",
          accountType: CashAccountType.CASH,
          openingBalance: "5000000.00",
          isDefault: true,
          bankName: null,
          accountNumber: null,
        },
        {
          code: "KAS-BRANKAS",
          name: "Brankas Utama Apotek",
          accountType: CashAccountType.CASH,
          openingBalance: "25000000.00",
          isDefault: false,
          bankName: null,
          accountNumber: null,
        },
        {
          code: "BANK-BCA",
          name: "Rekening Operasional BCA",
          accountType: CashAccountType.BANK,
          openingBalance: "65000000.00",
          isDefault: false,
          bankName: "Bank Central Asia (BCA)",
          accountNumber: "5420881920",
        },
        {
          code: "EWALLET-QRIS",
          name: "Dompet Merchant QRIS",
          accountType: CashAccountType.EWALLET,
          openingBalance: "4500000.00",
          isDefault: false,
          bankName: "QRIS Nasional",
          accountNumber: "ID-MERCHANT-001",
        },
      ];

      const cashAccMap = new Map<string, { id: string; balance: Prisma.Decimal }>();
      for (const acc of cashAccountsData) {
        const row = await tx.cashAccount.upsert({
          where: { apotekId_code: { apotekId: apotek.id, code: acc.code } },
          update: {
            name: acc.name,
            accountType: acc.accountType,
            openingBalance: D(acc.openingBalance),
            currentBalance: D(acc.openingBalance),
            isDefault: acc.isDefault,
            isActive: true,
            bankName: acc.bankName,
            accountNumber: acc.accountNumber,
            accountHolder: "PT Apotek Utama Farma",
          },
          create: {
            apotekId: apotek.id,
            code: acc.code,
            name: acc.name,
            accountType: acc.accountType,
            openingBalance: D(acc.openingBalance),
            currentBalance: D(acc.openingBalance),
            isDefault: acc.isDefault,
            isActive: true,
            bankName: acc.bankName,
            accountNumber: acc.accountNumber,
            accountHolder: "PT Apotek Utama Farma",
          },
        });
        cashAccMap.set(acc.code, { id: row.id, balance: D(acc.openingBalance) });
      }

      const pmConfigs: {
        channelId: PaymentChannelId;
        label: string;
        cashCode: string | null;
        mdrPercent: string;
      }[] = [
        { channelId: PaymentChannelId.PETTYCASH, label: "Uang Tunai", cashCode: "KAS-KASIR", mdrPercent: "0.00" },
        { channelId: PaymentChannelId.QRIS, label: "QRIS Statis/Dinamis", cashCode: "EWALLET-QRIS", mdrPercent: "0.70" },
        { channelId: PaymentChannelId.BANK_TRANSFER, label: "Transfer Bank BCA", cashCode: "BANK-BCA", mdrPercent: "0.00" },
        { channelId: PaymentChannelId.EDC, label: "Kartu Debit / EDC", cashCode: "BANK-BCA", mdrPercent: "1.00" },
        { channelId: PaymentChannelId.CREDIT, label: "Piutang / Tempo", cashCode: null, mdrPercent: "0.00" },
      ];
      for (const pm of pmConfigs) {
        const accId = pm.cashCode ? cashAccMap.get(pm.cashCode)!.id : null;
        await tx.paymentMethodConfig.upsert({
          where: {
            apotekId_channelId: { apotekId: apotek.id, channelId: pm.channelId },
          },
          update: { label: pm.label, cashAccountId: accId, mdrPercent: D(pm.mdrPercent), isActive: true },
          create: {
            apotekId: apotek.id,
            channelId: pm.channelId,
            label: pm.label,
            cashAccountId: accId,
            mdrPercent: D(pm.mdrPercent),
            isActive: true,
          },
        });
      }

      // 4. Kontak Terpadu: PBF Supplier, Dokter, Pelanggan/Pasien
      async function upsertContact(
        type: ContactType,
        name: string,
        phone: string,
        address: string,
        email?: string,
      ) {
        const existing = await tx.contact.findFirst({
          where: { apotekId: apotek.id, contactType: type, name },
        });
        if (existing) {
          return tx.contact.update({
            where: { id: existing.id },
            data: { phone, address, email, notes: "[SIM]", deletedAt: null },
          });
        }
        return tx.contact.create({
          data: {
            apotekId: apotek.id,
            contactType: type,
            name,
            phone,
            address,
            email,
            notes: "[SIM]",
          },
        });
      }

      const supplierDefs = [
        {
          name: "PT Bina San Prima (PBF)",
          phone: "021-8890121",
          address: "Kawasan Industri Pulogadung Blok N-12, Jakarta Timur",
          email: "order@bsp-pbf.id",
          pbfCode: "PBF-BSP-01",
          top: 30,
          sipa: "SIPA-PBF/2025/091",
          cdob: "CDOB-BSP-2025",
        },
        {
          name: "PT Enseval Putera Megatrading",
          phone: "021-4602880",
          address: "Jl. Pulo Lentut No. 10, Kawasan Industri Pulogadung, Jakarta",
          email: "sales.jkt@enseval.co.id",
          pbfCode: "PBF-EPM-02",
          top: 21,
          sipa: "SIPA-PBF/2025/104",
          cdob: "CDOB-EPM-2025",
        },
        {
          name: "PT Anugrah Argon Medica",
          phone: "021-7454200",
          address: "Jl. Raya Serpong KM 7, Tangerang Selatan",
          email: "order@anugrahargon.id",
          pbfCode: "PBF-AAM-03",
          top: 30,
          sipa: "SIPA-PBF/2025/118",
          cdob: "CDOB-AAM-2025",
        },
        {
          name: "PT Kimia Farma Trading & Distribusi",
          phone: "021-3842701",
          address: "Jl. Budi Utomo No. 1, Pasar Baru, Jakarta Pusat",
          email: "pbf@kimiafarmatd.co.id",
          pbfCode: "PBF-KFTD-04",
          top: 14,
          sipa: "SIPA-PBF/2025/002",
          cdob: "CDOB-KFTD-2025",
        },
      ];

      const suppliers = [];
      for (const s of supplierDefs) {
        const c = await upsertContact(ContactType.SUPPLIER, s.name, s.phone, s.address, s.email);
        await tx.supplierProfile.upsert({
          where: { contactId: c.id },
          update: {
            pbfCode: s.pbfCode,
            creditPaymentDueInDays: s.top,
            sipaNumber: s.sipa,
            goodPracticeCertificateNumber: s.cdob,
            returnBeforeExpiredInMonths: 3,
          },
          create: {
            contactId: c.id,
            pbfCode: s.pbfCode,
            creditPaymentDueInDays: s.top,
            sipaNumber: s.sipa,
            goodPracticeCertificateNumber: s.cdob,
            returnBeforeExpiredInMonths: 3,
          },
        });
        suppliers.push(c);
      }

      const physicianDefs = [
        {
          name: "dr. Hendra Wijaya, Sp.PD",
          phone: "0812-8801-1101",
          address: "RS Medika Kebayoran, Jl. Gandaria I No. 18, Jakarta Selatan",
          sip: "503/SIP-DKT/JKS/2024/0112",
          spec: "Penyakit Dalam",
        },
        {
          name: "dr. Rina Kartika, Sp.A",
          phone: "0813-9012-2202",
          address: "Klinik Anak Sehat, Jl. Kemang Timur No. 45, Jakarta Selatan",
          sip: "503/SIP-DKT/JKS/2024/0289",
          spec: "Spesialis Anak",
        },
        {
          name: "dr. Bima Prakasa, Sp.KJ",
          phone: "0811-7704-3303",
          address: "Klinik Jiwa & Saraf Dharmawangsa, Jakarta Selatan",
          sip: "503/SIP-DKT/JKS/2025/0041",
          spec: "Kedokteran Jiwa",
        },
        {
          name: "dr. Nadia Larasati",
          phone: "0815-6620-4404",
          address: "Praktek Umum Jl. Radio Dalam Raya No. 72, Jakarta Selatan",
          sip: "503/SIP-DKT/JKS/2025/0510",
          spec: "Dokter Umum",
        },
      ];

      const physicians = [];
      for (const d of physicianDefs) {
        const c = await upsertContact(ContactType.PHYSICIAN, d.name, d.phone, d.address);
        await tx.physicianProfile.upsert({
          where: { contactId: c.id },
          update: { sip: d.sip, specialization: d.spec },
          create: { contactId: c.id, sip: d.sip, specialization: d.spec },
        });
        physicians.push(c);
      }

      const customerDefs = [
        { name: "Budi Santoso", phone: "0812-9000-001", address: "Jl. Panglima Polim V No. 12, Jakarta Selatan", sex: Sex.L, member: "VIP" },
        { name: "Siti Aminah", phone: "0813-9000-002", address: "Jl. Wijaya IX No. 4, Kebayoran Baru", sex: Sex.P, member: "MEMBER" },
        { name: "Andi Pratama", phone: "0815-9000-003", address: "Jl. Cipete Raya No. 88, Jakarta Selatan", sex: Sex.L, member: "UMUM" },
        { name: "Dewi Lestari", phone: "0817-9000-004", address: "Jl. Bangka II No. 19, Mampang Prapatan", sex: Sex.P, member: "MEMBER" },
        { name: "Rizky Ramadhan", phone: "0818-9000-005", address: "Jl. Fatmawati No. 31, Cilandak", sex: Sex.L, member: "UMUM" },
        { name: "Klinik Sehat Sentosa", phone: "021-7201881", address: "Jl. Melawai Raya No. 102, Kebayoran Baru", sex: null, member: "KLINIK" },
        { name: "Ratna Permata Sari", phone: "0819-9000-007", address: "Jl. Senopati No. 55, Jakarta Selatan", sex: Sex.P, member: "VIP" },
        { name: "Heri Gunawan", phone: "0811-9000-008", address: "Jl. Darmawangsa X No. 8, Jakarta Selatan", sex: Sex.L, member: "UMUM" },
        { name: "Maya Puspita", phone: "0821-9000-009", address: "Jl. Taman Brawijaya No. 14, Jakarta Selatan", sex: Sex.P, member: "MEMBER" },
        { name: "Klinik Pratama Medika", phone: "021-7591220", address: "Jl. TB Simatupang No. 25, Cilandak", sex: null, member: "KLINIK" },
      ];

      const customers = [];
      let nextCustSeq = 101;
      for (const cu of customerDefs) {
        const c = await upsertContact(ContactType.CUSTOMER, cu.name, cu.phone, cu.address);
        const existingProf = await tx.customerProfile.findUnique({
          where: { contactId: c.id },
        });
        if (!existingProf) {
          let codeNum = "";
          while (true) {
            const candidate = String(nextCustSeq).padStart(6, "0");
            const conflict = await tx.customerProfile.findFirst({
              where: {
                apotekId: apotek.id,
                OR: [
                  { contactCode: `CUS${candidate}` },
                  { medicalRecordCode: `EMR${candidate}` },
                ],
              },
              select: { contactId: true },
            });
            nextCustSeq += 1;
            if (!conflict) {
              codeNum = candidate;
              break;
            }
          }
          await tx.customerProfile.create({
            data: {
              contactId: c.id,
              apotekId: apotek.id,
              contactCode: `CUS${codeNum}`,
              medicalRecordCode: `EMR${codeNum}`,
              sex: cu.sex,
              membershipCode: cu.member,
              totalReceivableLimit: cu.member === "KLINIK" ? D("15000000.00") : D("2000000.00"),
            },
          });
        }
        customers.push(c);
      }

      // Sinkronkan DocumentSequence CUS & EMR agar tidak bentrok
      for (const seqKey of ["CUS", "EMR"]) {
        const curSeq = await tx.documentSequence.findUnique({
          where: { apotekId_key: { apotekId: apotek.id, key: seqKey } },
        });
        if (!curSeq || curSeq.lastValue < nextCustSeq) {
          await tx.documentSequence.upsert({
            where: { apotekId_key: { apotekId: apotek.id, key: seqKey } },
            update: { lastValue: nextCustSeq },
            create: { apotekId: apotek.id, key: seqKey, lastValue: nextCustSeq },
          });
        }
      }

      // 5. Upsert 22 Produk Farmasi & Multi-Satuan + Harga Jual Bertingkat
      type CreatedProductInfo = {
        def: SimProductDef;
        productId: string;
        baseUnitId: string;
        boxUnitId?: string;
        boxQty: number;
        taxId: string;
        taxPercentage: Prisma.Decimal;
        sellBaseTierId: string;
        sellBasePrice: Prisma.Decimal;
      };

      const productInfos: CreatedProductInfo[] = [];
      const productBySku = new Map<string, CreatedProductInfo>();

      for (const def of SIM_PRODUCTS) {
        const taxId = def.taxKey === "ppn" ? taxPpn.id : taxNone.id;
        const taxPct = def.taxKey === "ppn" ? D("11.00") : D("0.00");
        const rackId = rackMap.get(def.rackKey)!;

        const prod = await tx.product.upsert({
          where: { apotekId_sku: { apotekId: apotek.id, sku: def.sku } },
          update: {
            barcode: def.barcode,
            nie: def.nie,
            name: def.name,
            manufacturer: def.manufacturer,
            sediaan: def.sediaan,
            zatAktif: def.zatAktif,
            drugClassification: def.drugClassification,
            isPrescriptionRequired: def.isPrescriptionRequired,
            rackLocationId: rackId,
            taxId,
            priceBuyRef: D(def.priceBuyRef),
            priceHet: D(def.priceHet),
            priceSellType: PriceSellType.AUTOMATIC,
            stockMinimum: def.stockMinimum,
            stockMaximum: def.stockMaximum,
            allowedToSell: true,
            displayInCatalog: true,
            deletedAt: null,
          },
          create: {
            apotekId: apotek.id,
            sku: def.sku,
            barcode: def.barcode,
            nie: def.nie,
            name: def.name,
            productType: "Obat",
            manufacturer: def.manufacturer,
            sediaan: def.sediaan,
            zatAktif: def.zatAktif,
            drugClassification: def.drugClassification,
            isPrescriptionRequired: def.isPrescriptionRequired,
            rackLocationId: rackId,
            taxId,
            priceBuyRef: D(def.priceBuyRef),
            priceHet: D(def.priceHet),
            priceSellType: PriceSellType.AUTOMATIC,
            stockMinimum: def.stockMinimum,
            stockMaximum: def.stockMaximum,
            allowedToSell: true,
            displayInCatalog: true,
          },
        });

        for (const catName of def.categoryNames) {
          const cid = categoryMap.get(catName);
          if (cid) {
            await tx.productCategory.upsert({
              where: { productId_categoryId: { productId: prod.id, categoryId: cid } },
              update: {},
              create: { productId: prod.id, categoryId: cid },
            });
          }
        }

        const baseUnit = await tx.packagingUnit.upsert({
          where: { productId_code: { productId: prod.id, code: def.baseUnitCode } },
          update: {
            label: def.baseUnitLabel,
            isDefault: true,
            dividend: D(1),
            divisor: D(1),
          },
          create: {
            productId: prod.id,
            code: def.baseUnitCode,
            label: def.baseUnitLabel,
            isDefault: true,
            isBpomReportingUnit: false,
            dividend: D(1),
            divisor: D(1),
          },
        });

        let boxUnitId: string | undefined;
        const boxQty = def.packBoxQty ?? 1;
        if (def.packBoxLabel && def.packBoxQty && def.packBoxQty > 1) {
          const boxUnit = await tx.packagingUnit.upsert({
            where: { productId_code: { productId: prod.id, code: "key_box" } },
            update: {
              label: def.packBoxLabel,
              isDefault: false,
              isBpomReportingUnit: true,
              dividend: D(def.packBoxQty),
              divisor: D(1),
            },
            create: {
              productId: prod.id,
              code: "key_box",
              label: def.packBoxLabel,
              isDefault: false,
              isBpomReportingUnit: true,
              dividend: D(def.packBoxQty),
              divisor: D(1),
            },
          });
          boxUnitId = boxUnit.id;
        }

        const existingBaseTier = await tx.priceSellTier.findFirst({
          where: {
            productId: prod.id,
            packagingUnitId: baseUnit.id,
            channel: PriceChannel.OFFLINE,
            minQty: null,
          },
        });
        const baseTier = existingBaseTier
          ? await tx.priceSellTier.update({
              where: { id: existingBaseTier.id },
              data: { value: D(def.sellPriceBase) },
            })
          : await tx.priceSellTier.create({
              data: {
                productId: prod.id,
                packagingUnitId: baseUnit.id,
                channel: PriceChannel.OFFLINE,
                value: D(def.sellPriceBase),
                minQty: null,
                notes: "Harga jual eceran default",
              },
            });

        // Harga grosir >= 5 unit satuan dasar
        const existingWhTier = await tx.priceSellTier.findFirst({
          where: {
            productId: prod.id,
            packagingUnitId: baseUnit.id,
            channel: PriceChannel.OFFLINE,
            minQty: 5,
          },
        });
        const wholesalePrice = D(def.sellPriceBase).mul(D("0.94")).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP);
        if (!existingWhTier) {
          await tx.priceSellTier.create({
            data: {
              productId: prod.id,
              packagingUnitId: baseUnit.id,
              channel: PriceChannel.OFFLINE,
              value: wholesalePrice,
              minQty: 5,
              notes: "Harga grosir min. 5",
            },
          });
        }

        if (boxUnitId && def.sellPriceBox) {
          const existingBoxTier = await tx.priceSellTier.findFirst({
            where: {
              productId: prod.id,
              packagingUnitId: boxUnitId,
              channel: PriceChannel.OFFLINE,
              minQty: null,
            },
          });
          if (!existingBoxTier) {
            await tx.priceSellTier.create({
              data: {
                productId: prod.id,
                packagingUnitId: boxUnitId,
                channel: PriceChannel.OFFLINE,
                value: D(def.sellPriceBox),
                minQty: null,
                notes: "Harga kemasan box",
              },
            });
          }
        }

        const info: CreatedProductInfo = {
          def,
          productId: prod.id,
          baseUnitId: baseUnit.id,
          boxUnitId,
          boxQty,
          taxId,
          taxPercentage: taxPct,
          sellBaseTierId: baseTier.id,
          sellBasePrice: D(def.sellPriceBase),
        };
        productInfos.push(info);
        productBySku.set(def.sku, info);
      }

      // 6. Surat Pesanan (PO/SP) -> 5 PO lintas status & jenis
      const poSpecs = [
        {
          code: "PO-SIM-001",
          type: PurchaseOrderType.REGULER,
          status: PurchaseOrderStatus.RECEIVED,
          supplierIdx: 0,
          daysBack: 30,
          items: [
            { sku: "OBT-PCM-500", qty: 120 },
            { sku: "SIM-OBT-IBU400", qty: 75 },
            { sku: "SIM-OBT-VITC500", qty: 70 },
          ],
        },
        {
          code: "PO-SIM-002",
          type: PurchaseOrderType.PSIKOTROPIKA,
          status: PurchaseOrderStatus.RECEIVED,
          supplierIdx: 1,
          daysBack: 26,
          items: [{ sku: "SIM-OBT-ALPRA05", qty: 24 }],
        },
        {
          code: "PO-SIM-003",
          type: PurchaseOrderType.NARKOTIKA,
          status: PurchaseOrderStatus.RECEIVED,
          supplierIdx: 3,
          daysBack: 24,
          items: [{ sku: "SIM-OBT-COD10", qty: 20 }],
        },
        {
          code: "PO-SIM-004",
          type: PurchaseOrderType.REGULER,
          status: PurchaseOrderStatus.SENT,
          supplierIdx: 2,
          daysBack: 3,
          items: [
            { sku: "SIM-OBT-CEF500", qty: 25 },
            { sku: "SIM-ALK-GLOVES", qty: 20 },
          ],
        },
        {
          code: "PO-SIM-005",
          type: PurchaseOrderType.PREKURSOR,
          status: PurchaseOrderStatus.DRAFT,
          supplierIdx: 0,
          daysBack: 1,
          items: [{ sku: "SIM-OBT-OBHSYR", qty: 30 }],
        },
      ];

      const poIdByCode = new Map<string, string>();
      for (const po of poSpecs) {
        let estTotal = D(0);
        const itemCreates = po.items.map((it) => {
          const p = productBySku.get(it.sku)!;
          const unitPrice = D(p.def.priceBuyRef);
          const sub = unitPrice.mul(D(it.qty)).toDecimalPlaces(2);
          estTotal = estTotal.add(sub);
          return {
            productId: p.productId,
            packagingUnitId: p.baseUnitId,
            qtyOrdered: D(it.qty),
            qtyReceived:
              po.status === PurchaseOrderStatus.RECEIVED ? D(it.qty) : D(0),
            estimatedUnitPrice: unitPrice,
            estimatedSubtotal: sub,
          };
        });

        const createdPo = await tx.purchaseOrder.create({
          data: {
            apotekId: apotek.id,
            poCode: po.code,
            poType: po.type,
            status: po.status,
            supplierId: suppliers[po.supplierIdx].id,
            warehouseId: warehouseMain.id,
            orderDate: daysAgo(po.daysBack, 9, 15),
            expectedDate: daysAgo(Math.max(0, po.daysBack - 2), 14, 0),
            estimatedTotal: estTotal,
            notes: "[SIM] Surat Pesanan operasional bulanan",
            createdByUserId: apotekerUser.id,
            items: { create: itemCreates },
          },
        });
        poIdByCode.set(po.code, createdPo.id);
      }

      // 7. Faktur Pembelian (8 faktur dalam 30 hari) + Batch FEFO beragam horizon ED
      type LotRuntime = {
        id: string;
        productId: string;
        warehouseId: string;
        sku: string;
        batchCode: string;
        expireDate: Date;
        unitCost: Prisma.Decimal;
        qtyRemaining: Prisma.Decimal;
      };
      const allMainLots: LotRuntime[] = [];

      type PurchaseLineSpec = {
        sku: string;
        qty: number;
        batchCode: string;
        expireDate: Date;
      };

      const purchaseInvoicesSpec: {
        code: string;
        extCode: string;
        supplierIdx: number;
        poCode?: string;
        daysBack: number;
        paymentMethod: PaymentMethod;
        topDays: number;
        paidAtCash?: boolean;
        paidPartialAmount?: string;
        lines: PurchaseLineSpec[];
      }[] = [
        {
          code: "PIN-SIM-001",
          extCode: "BSP/INV/2026/1101",
          supplierIdx: 0,
          poCode: "PO-SIM-001",
          daysBack: 29,
          paymentMethod: PaymentMethod.TRANSFER,
          topDays: 0,
          lines: [
            { sku: "OBT-PCM-500", qty: 90, batchCode: "SIM-PCM-26A", expireDate: daysFromNow(360) },
            { sku: "SIM-OBT-IBU400", qty: 65, batchCode: "SIM-IBU-26A", expireDate: daysFromNow(410) },
            { sku: "SIM-OBT-VITC500", qty: 65, batchCode: "SIM-VTC-26A", expireDate: daysFromNow(290) },
            { sku: "SIM-OBT-NEURO", qty: 45, batchCode: "SIM-NRB-26A", expireDate: daysFromNow(380) },
          ],
        },
        {
          code: "PIN-SIM-002",
          extCode: "EPM/INV/2026/8821",
          supplierIdx: 1,
          poCode: "PO-SIM-002",
          daysBack: 25,
          paymentMethod: PaymentMethod.KREDIT,
          topDays: 20, // Jatuh tempo 5 hari lalu (OVERDUE untuk tab Utang)
          lines: [
            { sku: "OBT-AMX-500", qty: 80, batchCode: "SIM-AMX-26A", expireDate: daysFromNow(320) },
            { sku: "SIM-OBT-ALPRA05", qty: 24, batchCode: "SIM-ALP-26A", expireDate: daysFromNow(420) },
            { sku: "SIM-OBT-OMP20", qty: 70, batchCode: "SIM-OMP-26A", expireDate: daysFromNow(300) },
          ],
        },
        {
          code: "PIN-SIM-003",
          extCode: "KFTD/INV/2026/4409",
          supplierIdx: 3,
          poCode: "PO-SIM-003",
          daysBack: 23,
          paymentMethod: PaymentMethod.TRANSFER,
          topDays: 0,
          lines: [
            { sku: "SIM-OBT-COD10", qty: 20, batchCode: "SIM-COD-26A", expireDate: daysFromNow(480) },
            { sku: "SIM-OBT-SIM20", qty: 60, batchCode: "SIM-SIM-26A", expireDate: daysFromNow(310) },
            { sku: "SIM-OBT-AML10", qty: 85, batchCode: "SIM-AML-26A", expireDate: daysFromNow(350) },
            { sku: "SIM-OBT-MET500", qty: 75, batchCode: "SIM-MET-26A", expireDate: daysFromNow(390) },
          ],
        },
        {
          code: "PIN-SIM-004",
          extCode: "AAM/INV/2026/7102",
          supplierIdx: 2,
          daysBack: 19,
          paymentMethod: PaymentMethod.KREDIT,
          topDays: 24, // Jatuh tempo +5 hari ke depan, dibayar sebagian
          paidPartialAmount: "800000.00",
          lines: [
            { sku: "SIM-OBT-AZT500", qty: 30, batchCode: "SIM-AZT-26A", expireDate: daysFromNow(270) },
            { sku: "SIM-OBT-CTZ10", qty: 75, batchCode: "SIM-CTZ-26A", expireDate: daysFromNow(330) },
            { sku: "SIM-OBT-SLB4", qty: 50, batchCode: "SIM-SLB-26A", expireDate: daysFromNow(400) },
            { sku: "SIM-OBT-ANTSYR", qty: 40, batchCode: "SIM-ANT-26A", expireDate: daysFromNow(220) },
          ],
        },
        {
          code: "PIN-SIM-005",
          extCode: "BSP/INV/2026/1289",
          supplierIdx: 0,
          daysBack: 15,
          paymentMethod: PaymentMethod.TUNAI,
          topDays: 0,
          // Batch khusus ED beragam (Expired, <=30h, <=90h, <=180h) agar halaman Kedaluwarsa kaya data
          lines: [
            { sku: "OBT-PCM-500", qty: 4, batchCode: "SIM-PCM-EDPAST", expireDate: daysFromNow(-12) },
            { sku: "SIM-OBT-CTZ10", qty: 3, batchCode: "SIM-CTZ-EDPAST", expireDate: daysFromNow(-4) },
            { sku: "SIM-OBT-IBU400", qty: 5, batchCode: "SIM-IBU-ED10", expireDate: daysFromNow(10) },
            { sku: "SIM-OBT-ANTSYR", qty: 4, batchCode: "SIM-ANT-ED19", expireDate: daysFromNow(19) },
            { sku: "SIM-OBT-BETA", qty: 24, batchCode: "SIM-BET-26A", expireDate: daysFromNow(240) },
          ],
        },
        {
          code: "PIN-SIM-006",
          extCode: "AAM/INV/2026/7355",
          supplierIdx: 2,
          daysBack: 11,
          paymentMethod: PaymentMethod.KREDIT,
          topDays: 30, // Jatuh tempo 19 hari lagi (belum jatuh tempo)
          lines: [
            { sku: "SIM-OBT-OMP20", qty: 6, batchCode: "SIM-OMP-ED26", expireDate: daysFromNow(26) },
            { sku: "SIM-OBT-VITC500", qty: 8, batchCode: "SIM-VTC-ED45", expireDate: daysFromNow(45) },
            { sku: "SIM-OBT-AML10", qty: 9, batchCode: "SIM-AML-ED65", expireDate: daysFromNow(65) },
            { sku: "SIM-OBT-SIM20", qty: 7, batchCode: "SIM-SIM-ED84", expireDate: daysFromNow(84) },
            { sku: "SIM-ALK-MASK", qty: 35, batchCode: "SIM-MSK-26A", expireDate: daysFromNow(520) },
          ],
        },
        {
          code: "PIN-SIM-007",
          extCode: "EPM/INV/2026/9110",
          supplierIdx: 1,
          daysBack: 6,
          paymentMethod: PaymentMethod.TRANSFER,
          topDays: 0,
          lines: [
            { sku: "SIM-OBT-MET500", qty: 10, batchCode: "SIM-MET-ED125", expireDate: daysFromNow(125) },
            { sku: "SIM-OBT-NEURO", qty: 6, batchCode: "SIM-NRB-ED155", expireDate: daysFromNow(155) },
            { sku: "SIM-OBT-CEF500", qty: 4, batchCode: "SIM-CEF-LOW", expireDate: daysFromNow(250) },
            { sku: "SIM-OBT-OBHSYR", qty: 4, batchCode: "SIM-OBH-LOW", expireDate: daysFromNow(260) },
            { sku: "SIM-OBT-HYDROC", qty: 3, batchCode: "SIM-HYD-LOW", expireDate: daysFromNow(280) },
          ],
        },
        {
          code: "PIN-SIM-008",
          extCode: "KFTD/INV/2026/4799",
          supplierIdx: 3,
          daysBack: 2,
          paymentMethod: PaymentMethod.TRANSFER,
          topDays: 0,
          lines: [
            { sku: "OBT-PCM-500", qty: 40, batchCode: "SIM-PCM-26B", expireDate: daysFromNow(490) },
            { sku: "OBT-AMX-500", qty: 30, batchCode: "SIM-AMX-26B", expireDate: daysFromNow(460) },
            { sku: "SIM-OBT-SLB4", qty: 5, batchCode: "SIM-SLB-ED170", expireDate: daysFromNow(170) },
          ],
        },
      ];

      const purchaseInvoicesCreated: {
        id: string;
        code: string;
        supplierId: string;
        grandTotal: Prisma.Decimal;
        daysBack: number;
        paymentMethod: PaymentMethod;
        paidPartialAmount?: string;
        firstItemId: string;
        firstProductId: string;
        firstBaseUnitId: string;
        firstLotId: string;
        firstUnitCost: Prisma.Decimal;
      }[] = [];

      for (const pin of purchaseInvoicesSpec) {
        const invDate = daysAgo(pin.daysBack, 11, 20);
        const dueDate = new Date(invDate.getTime() + pin.topDays * 86_400_000);
        let prodTotal = D(0);

        const preparedLines = pin.lines.map((line) => {
          const p = productBySku.get(line.sku)!;
          const unitCost = D(p.def.priceBuyRef);
          const qtyD = D(line.qty);
          const lineSub = unitCost.mul(qtyD).toDecimalPlaces(2);
          prodTotal = prodTotal.add(lineSub);
          const unitTax = p.taxPercentage.gt(0)
            ? unitCost.sub(unitCost.div(D(1).add(p.taxPercentage.div(100)))).toDecimalPlaces(6)
            : D(0);
          const lineTax = unitTax.mul(qtyD).toDecimalPlaces(4);
          return {
            product: p,
            qty: qtyD,
            unitCost,
            lineSub,
            unitTax,
            lineTax,
            batchCode: line.batchCode,
            expireDate: line.expireDate,
          };
        });

        const inv = await tx.purchaseInvoice.create({
          data: {
            apotekId: apotek.id,
            supplierId: suppliers[pin.supplierIdx].id,
            warehouseId: warehouseMain.id,
            invoiceCode: pin.code,
            extInvoiceCode: pin.extCode,
            poCode: pin.poCode ?? null,
            purchaseOrderId: pin.poCode ? (poIdByCode.get(pin.poCode) ?? null) : null,
            status: PurchaseInvoiceStatus.POSTED,
            invoiceDate: invDate,
            suppliedAt: invDate,
            paymentMethod: pin.paymentMethod,
            paymentDayTerm: pin.topDays,
            paymentDueDate: dueDate,
            taxType: TaxType.TAX_INCLUDED,
            productTotalValue: prodTotal,
            grandTotal: prodTotal,
            notes: "[SIM] Penerimaan faktur PBF simulasi",
            createdByUserId: apotekerUser.id,
            createdAt: invDate,
          },
        });

        let firstMeta: {
          firstItemId: string;
          firstProductId: string;
          firstBaseUnitId: string;
          firstLotId: string;
          firstUnitCost: Prisma.Decimal;
        } | null = null;

        for (const pl of preparedLines) {
          const invItem = await tx.purchaseInvoiceItem.create({
            data: {
              purchaseInvoiceId: inv.id,
              productId: pl.product.productId,
              packagingUnitId: pl.product.baseUnitId,
              basePackagingUnitId: pl.product.baseUnitId,
              qty: pl.qty,
              unitDividend: D(1),
              unitDivisor: D(1),
              baseQty: pl.qty,
              baseValue: pl.unitCost,
              cogsValue: pl.unitCost,
              taxId: pl.product.taxId,
              taxPercentage: pl.product.taxPercentage,
              unitTaxValue: pl.unitTax,
              lineTaxValue: pl.lineTax,
              subtotalValue: pl.lineSub,
              batchCode: pl.batchCode,
              expireDate: pl.expireDate,
            },
          });

          const lot = await tx.stockLot.create({
            data: {
              apotekId: apotek.id,
              productId: pl.product.productId,
              warehouseId: warehouseMain.id,
              supplierId: suppliers[pin.supplierIdx].id,
              ownerId: "SIM",
              purchaseInvoiceItemId: invItem.id,
              batchCode: pl.batchCode,
              expireDate: pl.expireDate,
              unitCost: pl.unitCost,
              qtyInitial: pl.qty,
              qtyRemaining: pl.qty,
              suppliedAt: invDate,
            },
          });

          await tx.stockMutation.create({
            data: {
              apotekId: apotek.id,
              productId: pl.product.productId,
              warehouseId: warehouseMain.id,
              stockLotId: lot.id,
              mutationType: StockMutationType.PURCHASE_IN,
              qtyDelta: pl.qty,
              unitCost: pl.unitCost,
              purchaseInvoiceId: inv.id,
              notes: `[SIM] Penerimaan faktur ${pin.code}`,
              createdAt: invDate,
            },
          });

          await tx.priceBuyHistory.create({
            data: {
              productId: pl.product.productId,
              supplierId: suppliers[pin.supplierIdx].id,
              value: pl.unitCost,
              suppliedAt: invDate,
            },
          });

          allMainLots.push({
            id: lot.id,
            productId: pl.product.productId,
            warehouseId: warehouseMain.id,
            sku: pl.product.def.sku,
            batchCode: pl.batchCode,
            expireDate: pl.expireDate,
            unitCost: pl.unitCost,
            qtyRemaining: pl.qty,
          });

          if (!firstMeta) {
            firstMeta = {
              firstItemId: invItem.id,
              firstProductId: pl.product.productId,
              firstBaseUnitId: pl.product.baseUnitId,
              firstLotId: lot.id,
              firstUnitCost: pl.unitCost,
            };
          }
        }

        await tx.ledgerEntry.createMany({
          data: [
            {
              apotekId: apotek.id,
              referenceType: LedgerReferenceType.PURCHASE_INVOICE,
              purchaseInvoiceId: inv.id,
              accountPath: `asset/inventory/warehouse/${warehouseMain.id}`,
              debit: prodTotal,
              credit: D(0),
              ownerId: "SIM",
              notes: `[SIM] Persediaan masuk ${pin.code}`,
              userCreatedAt: invDate,
            },
            {
              apotekId: apotek.id,
              referenceType: LedgerReferenceType.PURCHASE_INVOICE,
              purchaseInvoiceId: inv.id,
              accountPath:
                pin.paymentMethod === PaymentMethod.KREDIT
                  ? "liability/account-payable"
                  : "asset/cash-and-bank",
              debit: D(0),
              credit: prodTotal,
              ownerId: "SIM",
              notes: `[SIM] Pembelian ${pin.code}`,
              userCreatedAt: invDate,
            },
          ],
        });

        purchaseInvoicesCreated.push({
          id: inv.id,
          code: pin.code,
          supplierId: suppliers[pin.supplierIdx].id,
          grandTotal: prodTotal,
          daysBack: pin.daysBack,
          paymentMethod: pin.paymentMethod,
          paidPartialAmount: pin.paidPartialAmount,
          ...firstMeta!,
        });
      }

      // Helper alokasi FEFO (mengecualikan batch ED untuk penjualan normal)
      async function allocateFefoLot(
        sku: string,
        qtyNeeded: Prisma.Decimal,
        allowExpired = false,
      ): Promise<{ lot: LotRuntime; takeQty: Prisma.Decimal }[]> {
        const now = new Date();
        const candidates = allMainLots
          .filter(
            (l) =>
              l.sku === sku &&
              l.qtyRemaining.gt(0) &&
              (allowExpired || l.expireDate.getTime() > now.getTime() + 15 * 86_400_000),
          )
          .sort((a, b) => a.expireDate.getTime() - b.expireDate.getTime());

        let rem = qtyNeeded;
        const allocations: { lot: LotRuntime; takeQty: Prisma.Decimal }[] = [];
        for (const lot of candidates) {
          if (rem.lte(0)) break;
          const take = Prisma.Decimal.min(rem, lot.qtyRemaining);
          lot.qtyRemaining = lot.qtyRemaining.sub(take);
          rem = rem.sub(take);
          allocations.push({ lot, takeQty: take });
        }
        return allocations;
      }

      async function persistLotAllocations() {
        for (const lot of allMainLots) {
          await tx.stockLot.update({
            where: { id: lot.id },
            data: { qtyRemaining: lot.qtyRemaining },
          });
        }
      }

      // 8. Program Promo (Diskon Produk, Paket Bundling, Voucher)
      const pcmInfo = productBySku.get("OBT-PCM-500")!;
      const vitCInfo = productBySku.get("SIM-OBT-VITC500")!;
      const neuroInfo = productBySku.get("SIM-OBT-NEURO")!;
      const obhInfo = productBySku.get("SIM-OBT-OBHSYR")!;
      const ctzInfo = productBySku.get("SIM-OBT-CTZ10")!;
      const maskInfo = productBySku.get("SIM-ALK-MASK")!;
      const betaInfo = productBySku.get("SIM-OBT-BETA")!;

      await tx.productPromoDiscount.createMany({
        data: [
          {
            apotekId: apotek.id,
            code: "PRM-SIM-VITC15",
            name: "Diskon Imunitas Vitamin C 15%",
            productId: vitCInfo.productId,
            packagingUnitId: vitCInfo.baseUnitId,
            discountType: DiscountType.PERCENT,
            discountValue: D("15.00"),
            minQty: D(2),
            startsAt: daysAgo(20),
            endsAt: daysFromNow(25),
            quota: 100,
            usedCount: 14,
            isActive: true,
          },
          {
            apotekId: apotek.id,
            code: "PRM-SIM-OBH2000",
            name: "Potongan OBH Combi Rp 2.000",
            productId: obhInfo.productId,
            packagingUnitId: obhInfo.baseUnitId,
            discountType: DiscountType.FIXED,
            discountValue: D("2000.00"),
            minQty: D(1),
            startsAt: daysAgo(15),
            endsAt: daysFromNow(30),
            quota: 80,
            usedCount: 9,
            isActive: true,
          },
          {
            apotekId: apotek.id,
            code: "PRM-SIM-MASK10",
            name: "Promo Masker Medis 10%",
            productId: maskInfo.productId,
            packagingUnitId: maskInfo.baseUnitId,
            discountType: DiscountType.PERCENT,
            discountValue: D("10.00"),
            minQty: D(1),
            startsAt: daysAgo(28),
            endsAt: daysFromNow(15),
            quota: 50,
            usedCount: 18,
            isActive: true,
          },
          {
            apotekId: apotek.id,
            code: "PRM-SIM-PAST",
            name: "Promo Awal Bulan (Berakhir)",
            productId: pcmInfo.productId,
            packagingUnitId: pcmInfo.baseUnitId,
            discountType: DiscountType.PERCENT,
            discountValue: D("5.00"),
            minQty: D(2),
            startsAt: daysAgo(30),
            endsAt: daysAgo(5),
            quota: 40,
            usedCount: 31,
            isActive: false,
          },
        ],
      });

      await tx.productBundle.create({
        data: {
          apotekId: apotek.id,
          code: "BND-SIM-IMUN",
          name: "Paket Imunitas Keluarga",
          description: "Vitamin C 500mg + Vitamin B Complex + Masker 3-Ply",
          bundlePrice: D("58000.00"),
          startsAt: daysAgo(20),
          endsAt: daysFromNow(30),
          quota: 50,
          usedCount: 8,
          isActive: true,
          items: {
            create: [
              { productId: vitCInfo.productId, packagingUnitId: vitCInfo.baseUnitId, qty: D(1) },
              { productId: neuroInfo.productId, packagingUnitId: neuroInfo.baseUnitId, qty: D(1) },
              { productId: maskInfo.productId, packagingUnitId: maskInfo.baseUnitId, qty: D(1) },
            ],
          },
        },
      });

      await tx.productBundle.create({
        data: {
          apotekId: apotek.id,
          code: "BND-SIM-FLU",
          name: "Paket Redakan Flu & Demam",
          description: "Paracetamol + OBH Combi 100ml + Cetirizine",
          bundlePrice: D("26500.00"),
          startsAt: daysAgo(15),
          endsAt: daysFromNow(25),
          quota: 60,
          usedCount: 11,
          isActive: true,
          items: {
            create: [
              { productId: pcmInfo.productId, packagingUnitId: pcmInfo.baseUnitId, qty: D(1) },
              { productId: obhInfo.productId, packagingUnitId: obhInfo.baseUnitId, qty: D(1) },
              { productId: ctzInfo.productId, packagingUnitId: ctzInfo.baseUnitId, qty: D(1) },
            ],
          },
        },
      });

      await tx.productBundle.create({
        data: {
          apotekId: apotek.id,
          code: "BND-SIM-P3K",
          name: "Paket P3K Luka & Antiseptik",
          description: "Povidone Iodine 60ml + Masker Medis Box",
          bundlePrice: D("48000.00"),
          startsAt: daysAgo(25),
          endsAt: daysFromNow(40),
          quota: 30,
          usedCount: 5,
          isActive: true,
          items: {
            create: [
              { productId: betaInfo.productId, packagingUnitId: betaInfo.baseUnitId, qty: D(1) },
              { productId: maskInfo.productId, packagingUnitId: maskInfo.baseUnitId, qty: D(1) },
            ],
          },
        },
      });

      const vcrSehat = await tx.voucher.create({
        data: {
          apotekId: apotek.id,
          code: "VCR-SIM-SEHAT10",
          name: "Voucher Pelanggan Sehat 10%",
          discountType: DiscountType.PERCENT,
          discountValue: D("10.00"),
          maxDiscountValue: D("25000.00"),
          minPurchaseAmount: D("50000.00"),
          requireCustomer: false,
          startsAt: daysAgo(28),
          endsAt: daysFromNow(30),
          quota: 100,
          usedCount: 16,
          isActive: true,
        },
      });

      const vcrMember = await tx.voucher.create({
        data: {
          apotekId: apotek.id,
          code: "VCR-SIM-MEMBER25",
          name: "Potongan Member Rp 25.000",
          discountType: DiscountType.FIXED,
          discountValue: D("25000.00"),
          minPurchaseAmount: D("150000.00"),
          requireCustomer: true,
          startsAt: daysAgo(20),
          endsAt: daysFromNow(45),
          quota: 40,
          usedCount: 6,
          isActive: true,
        },
      });

      await tx.voucher.create({
        data: {
          apotekId: apotek.id,
          code: "VCR-SIM-EXPIRED",
          name: "Voucher Awal Bulan (Nonaktif)",
          discountType: DiscountType.FIXED,
          discountValue: D("10000.00"),
          minPurchaseAmount: D("75000.00"),
          requireCustomer: false,
          startsAt: daysAgo(30),
          endsAt: daysAgo(7),
          quota: 50,
          usedCount: 22,
          isActive: false,
        },
      });

      // 9. Template Racikan & Berkas Resep / Penebusan Resep (termasuk SIPNAP Psikotropika & Narkotika)
      const amxInfo = productBySku.get("OBT-AMX-500")!;
      const slbInfo = productBySku.get("SIM-OBT-SLB4")!;
      const ibuInfo = productBySku.get("SIM-OBT-IBU400")!;
      const ompInfo = productBySku.get("SIM-OBT-OMP20")!;
      const alpraInfo = productBySku.get("SIM-OBT-ALPRA05")!;
      const codInfo = productBySku.get("SIM-OBT-COD10")!;

      const concTemplateBatuk = await tx.concoctionTemplate.create({
        data: {
          apotekId: apotek.id,
          name: "Racikan SIM - Puyer Batuk Pilek Anak",
          notes: "3 x sehari 1 bungkus sesudah makan",
          outputPackagingKey: "key_sachet",
          outputPackagingName: "Bungkus",
          ingredients: {
            create: [
              { productId: pcmInfo.productId, packagingUnitId: pcmInfo.baseUnitId, qty: D("0.10"), notes: "Paracetamol dosis anak" },
              { productId: ctzInfo.productId, packagingUnitId: ctzInfo.baseUnitId, qty: D("0.05"), notes: "Cetirizine" },
              { productId: slbInfo.productId, packagingUnitId: slbInfo.baseUnitId, qty: D("0.05"), notes: "Salbutamol" },
            ],
          },
        },
      });

      await tx.concoctionTemplate.create({
        data: {
          apotekId: apotek.id,
          name: "Racikan SIM - Kapsul Nyeri Sendi",
          notes: "2 x sehari 1 kapsul sesudah makan",
          outputPackagingKey: "key_kapsul",
          outputPackagingName: "Kapsul",
          ingredients: {
            create: [
              { productId: ibuInfo.productId, packagingUnitId: ibuInfo.baseUnitId, qty: D("0.10"), notes: "Ibuprofen" },
              { productId: ompInfo.productId, packagingUnitId: ompInfo.baseUnitId, qty: D("0.05"), notes: "Proteksi lambung" },
            ],
          },
        },
      });

      const rxFiles: { id: string; code: string; daysBack: number; status: PrescriptionFileHandlingStatus }[] = [];
      for (let i = 1; i <= 5; i++) {
        const status =
          i <= 2
            ? PrescriptionFileHandlingStatus.FULLY_REDEEMED
            : i <= 4
              ? PrescriptionFileHandlingStatus.PARTIALLY_REDEEMED
              : PrescriptionFileHandlingStatus.NOT_YET_REDEEMED;
        const daysB = 26 - i * 4;
        const rf = await tx.prescriptionFile.create({
          data: {
            apotekId: apotek.id,
            prescriptionCode: `RXF-SIM-${String(i).padStart(3, "0")}`,
            prescriptionDate: daysAgo(daysB, 9, 0),
            rxCategory: "IN",
            inputType: i % 2 === 0 ? "e-Resep Klinik" : "Teks Digital",
            iterRx: i >= 3 ? 2 : 1,
            handlingStatus: status,
            isPartiallyRedeemed: status === PrescriptionFileHandlingStatus.PARTIALLY_REDEEMED,
            customerId: customers[i % customers.length].id,
            physicianId: physicians[i % physicians.length].id,
            pharmacistName: "apt. Nugrah Ramadhani, S.Farm",
            pharmacistSipa: "SIPA-1992/APT-001/2026",
            createdByUserId: apotekerUser.id,
            items: {
              create: [
                {
                  productId: amxInfo.productId,
                  packagingUnitId: amxInfo.baseUnitId,
                  qty: D(2),
                  redeemedQty: status === PrescriptionFileHandlingStatus.FULLY_REDEEMED ? D(2) : status === PrescriptionFileHandlingStatus.PARTIALLY_REDEEMED ? D(1) : D(0),
                  iter: i >= 3 ? 2 : 1,
                  text: "3 x 1 kaplet habiskan",
                },
                {
                  productId: pcmInfo.productId,
                  packagingUnitId: pcmInfo.baseUnitId,
                  qty: D(1),
                  redeemedQty: status === PrescriptionFileHandlingStatus.FULLY_REDEEMED ? D(1) : D(0),
                  iter: 1,
                  text: "Bila demam 3 x 1",
                },
              ],
            },
          },
        });
        rxFiles.push({ id: rf.id, code: rf.prescriptionCode, daysBack: daysB, status });
      }

      // 4 Resep CLOSED (ditebus bersama transaksi penjualan, termasuk Psikotropika & Narkotika untuk laporan SIPNAP!)
      // + 3 Resep OPEN (siap ditebus di kasir)
      const closedRxList: {
        id: string;
        code: string;
        daysBack: number;
        customerId: string;
        physicianId: string;
        items: { info: CreatedProductInfo; qty: number }[];
      }[] = [];

      const closedRxDefs = [
        {
          code: "RX-SIM-001",
          daysBack: 21,
          custIdx: 0,
          physIdx: 2, // dr. Bima Sp.KJ
          items: [
            { info: alpraInfo, qty: 1 },
            { info: ompInfo, qty: 1 },
          ],
          notes: "[SIM] Resep Psikotropika Alprazolam - 1x1 malam bila perlu",
        },
        {
          code: "RX-SIM-002",
          daysBack: 14,
          custIdx: 6,
          physIdx: 0, // dr. Hendra Sp.PD
          items: [
            { info: codInfo, qty: 1 },
            { info: amxInfo, qty: 2 },
          ],
          notes: "[SIM] Resep Narkotika Codeine 10mg batuk berat - 2x1",
        },
        {
          code: "RX-SIM-003",
          daysBack: 8,
          custIdx: 1,
          physIdx: 1,
          items: [
            { info: amxInfo, qty: 2 },
            { info: pcmInfo, qty: 2 },
          ],
          notes: "[SIM] Resep pasien ISPA",
        },
        {
          code: "RX-SIM-004",
          daysBack: 3,
          custIdx: 3,
          physIdx: 2,
          items: [
            { info: alpraInfo, qty: 1 },
            { info: slbInfo, qty: 1 },
          ],
          notes: "[SIM] Resep ulang Psikotropika & kontrol",
        },
      ];

      for (let i = 0; i < closedRxDefs.length; i++) {
        const rd = closedRxDefs[i];
        const rxDate = daysAgo(rd.daysBack, 11, 30);
        let gt = D("3000.00").add(D("2000.00"));
        const itemRows = rd.items.map((it) => {
          const sub = it.info.sellBasePrice.mul(D(it.qty)).toDecimalPlaces(2);
          gt = gt.add(sub);
          return {
            productId: it.info.productId,
            packagingUnitId: it.info.baseUnitId,
            qty: D(it.qty),
            priceSell: it.info.sellBasePrice,
            priceSellPerPackage: it.info.sellBasePrice,
            subtotal: sub,
          };
        });
        const createdRx = await tx.prescription.create({
          data: {
            apotekId: apotek.id,
            prescriptionFileId: rxFiles[i]?.id ?? null,
            prescriptionCode: rd.code,
            prescriptionDate: rxDate,
            name: `Resep ${rd.code}`,
            handlingStatus: PrescriptionHandlingStatus.CLOSED,
            customerId: customers[rd.custIdx].id,
            physicianId: physicians[rd.physIdx].id,
            priceEmbalase: D("2000.00"),
            priceService: D("3000.00"),
            grandTotal: gt,
            notes: rd.notes,
            createdByUserId: apotekerUser.id,
            createdAt: rxDate,
            items: { create: itemRows },
          },
        });
        closedRxList.push({
          id: createdRx.id,
          code: rd.code,
          daysBack: rd.daysBack,
          customerId: customers[rd.custIdx].id,
          physicianId: physicians[rd.physIdx].id,
          items: rd.items,
        });
      }

      // 3 Resep OPEN aktif untuk ditest penebusan di Kasir POS (termasuk 1 racikan)
      const openRxSpecs = [
        {
          code: "RX-SIM-101",
          custIdx: 2,
          physIdx: 1,
          daysBack: 1,
          withConcoction: true,
        },
        {
          code: "RX-SIM-102",
          custIdx: 4,
          physIdx: 0,
          daysBack: 0,
          withConcoction: false,
        },
        {
          code: "RX-SIM-103",
          custIdx: 7,
          physIdx: 3,
          daysBack: 0,
          withConcoction: false,
        },
      ];
      for (const orx of openRxSpecs) {
        const dt = daysAgo(orx.daysBack, 13, 15);
        await tx.prescription.create({
          data: {
            apotekId: apotek.id,
            prescriptionCode: orx.code,
            prescriptionDate: dt,
            name: orx.withConcoction ? "Resep Puyer Anak" : `Resep Rawat Jalan ${orx.code}`,
            handlingStatus: PrescriptionHandlingStatus.OPEN,
            customerId: customers[orx.custIdx].id,
            physicianId: physicians[orx.physIdx].id,
            priceEmbalase: D("2500.00"),
            priceService: D("3500.00"),
            grandTotal: amxInfo.sellBasePrice.add(pcmInfo.sellBasePrice).add(D("6000.00")),
            notes: "[SIM] Siap tebus di kasir POS",
            createdByUserId: apotekerUser.id,
            createdAt: dt,
            items: {
              create: [
                {
                  productId: amxInfo.productId,
                  packagingUnitId: amxInfo.baseUnitId,
                  qty: D(1),
                  priceSell: amxInfo.sellBasePrice,
                  priceSellPerPackage: amxInfo.sellBasePrice,
                  subtotal: amxInfo.sellBasePrice,
                  notes: "3 x 1 sesudah makan",
                },
                {
                  productId: pcmInfo.productId,
                  packagingUnitId: pcmInfo.baseUnitId,
                  qty: D(1),
                  priceSell: pcmInfo.sellBasePrice,
                  priceSellPerPackage: pcmInfo.sellBasePrice,
                  subtotal: pcmInfo.sellBasePrice,
                  notes: "Bila demam",
                },
              ],
            },
            ...(orx.withConcoction
              ? {
                  concoctions: {
                    create: [
                      {
                        templateId: concTemplateBatuk.id,
                        name: "Puyer Batuk Pilek Anak",
                        notes: "3 x 1 bungkus sesudah makan",
                        qty: D(10),
                        packagingUnitLabel: "Bungkus",
                        grandTotal: D("12500.00"),
                        components: {
                          create: [
                            {
                              productId: pcmInfo.productId,
                              packagingUnitId: pcmInfo.baseUnitId,
                              qty: D(1),
                              priceSell: pcmInfo.sellBasePrice,
                              priceSellPerPackage: pcmInfo.sellBasePrice,
                              subtotal: pcmInfo.sellBasePrice,
                            },
                            {
                              productId: ctzInfo.productId,
                              packagingUnitId: ctzInfo.baseUnitId,
                              qty: D("0.5"),
                              priceSell: ctzInfo.sellBasePrice,
                              priceSellPerPackage: ctzInfo.sellBasePrice,
                              subtotal: ctzInfo.sellBasePrice.mul(D("0.5")).toDecimalPlaces(2),
                            },
                          ],
                        },
                      },
                    ],
                  },
                }
              : {}),
          },
        });
      }

      // 10. Cashier Sessions (15 shift historis ditutup + 1 shift aktif hari ini)
      const sessionByDayBucket = new Map<number, string>();
      for (let d = 29; d >= 2; d -= 2) {
        const openedAt = daysAgo(d, 8, 0);
        const closedAt = daysAgo(d, 21, 5);
        const code = `SIM-SHIFT-${String(30 - d).padStart(2, "0")}`;
        const sess = await tx.cashierSession.create({
          data: {
            apotekId: apotek.id,
            code,
            openedById: kasirUser.id,
            openedAt,
            closedAt,
            closedById: kasirUser.id,
            isClosed: true,
            openingCash: D("1000000.00"),
            closingCashExpected: D("3450000.00"),
            closingCashActual: D("3450000.00"),
            cashVariance: D("0.00"),
            notes: "[SIM] Tutup shift harian",
          },
        });
        sessionByDayBucket.set(d, sess.id);
        sessionByDayBucket.set(d - 1, sess.id);
      }

      // Pastikan ada 1 sesi kasir aktif terbuka (dari seed awal atau buat baru)
      let activeSession = await tx.cashierSession.findFirst({
        where: { apotekId: apotek.id, isClosed: false },
        orderBy: { openedAt: "desc" },
      });
      if (!activeSession) {
        activeSession = await tx.cashierSession.create({
          data: {
            apotekId: apotek.id,
            code: "SIM-SHIFT-TODAY",
            openedById: kasirUser.id,
            openedAt: daysAgo(0, 8, 0),
            isClosed: false,
            openingCash: D("1500000.00"),
            notes: "[SIM] Shift aktif hari ini",
          },
        });
      }
      sessionByDayBucket.set(0, activeSession.id);
      sessionByDayBucket.set(1, activeSession.id);

      // 11. Penjualan 30 Hari Kebelakang (~72 transaksi termasuk hari ini + 7 hari terakhir padat)
      const otcBasketPool: string[] = [
        "OBT-PCM-500",
        "SIM-OBT-IBU400",
        "SIM-OBT-CTZ10",
        "SIM-OBT-VITC500",
        "SIM-OBT-NEURO",
        "SIM-OBT-ANTSYR",
        "SIM-OBT-BETA",
        "SIM-ALK-MASK",
        "SIM-OBT-AML10",
        "SIM-OBT-MET500",
        "SIM-OBT-SIM20",
        "SIM-OBT-OMP20",
        "OBT-AMX-500",
        "SIM-OBT-AZT500",
        "SIM-OBT-SLB4",
      ];

      let saleSeq = 1;
      const saleInvoicesCreated: {
        id: string;
        code: string;
        daysBack: number;
        grandTotal: Prisma.Decimal;
        customerId: string | null;
        isCredit: boolean;
        firstItemId: string;
        firstProductId: string;
        firstBaseUnitId: string;
        firstLotId: string;
        firstSellPrice: Prisma.Decimal;
        firstUnitCost: Prisma.Decimal;
      }[] = [];

      const cashInflowByAccount: Record<string, Prisma.Decimal> = {
        "KAS-KASIR": D(0),
        "BANK-BCA": D(0),
        "EWALLET-QRIS": D(0),
      };

      async function createSimulatedSale(opts: {
        daysBack: number;
        hour: number;
        minute: number;
        lines: { sku: string; qty: number; prescriptionId?: string }[];
        customerId?: string | null;
        physicianId?: string | null;
        channel: PaymentChannelId;
        splitQris?: boolean;
        voucher?: { id: string; code: string; discount: Prisma.Decimal };
        embalase?: Prisma.Decimal;
        service?: Prisma.Decimal;
        isVoided?: boolean;
      }) {
        const saleDate = daysAgo(opts.daysBack, opts.hour, opts.minute);
        const code = `SIN-SIM-${String(saleSeq++).padStart(4, "0")}`;
        const sessId = sessionByDayBucket.get(opts.daysBack) ?? activeSession!.id;

        const preparedItems: {
          info: CreatedProductInfo;
          qty: Prisma.Decimal;
          subtotal: Prisma.Decimal;
          cogsTotal: Prisma.Decimal;
          allocs: { lot: LotRuntime; takeQty: Prisma.Decimal }[];
          prescriptionId?: string;
        }[] = [];

        let itemsSubtotal = D(0);
        for (const l of opts.lines) {
          const info = productBySku.get(l.sku)!;
          const qtyD = D(l.qty);
          const allocs = opts.isVoided
            ? []
            : await allocateFefoLot(l.sku, qtyD, false);
          if (!opts.isVoided && allocs.length === 0) continue;

          let cogs = D(0);
          for (const a of allocs) {
            cogs = cogs.add(a.takeQty.mul(a.lot.unitCost));
          }
          const sub = info.sellBasePrice.mul(qtyD).toDecimalPlaces(2);
          itemsSubtotal = itemsSubtotal.add(sub);
          preparedItems.push({
            info,
            qty: qtyD,
            subtotal: sub,
            cogsTotal: cogs.toDecimalPlaces(4),
            allocs,
            prescriptionId: l.prescriptionId,
          });
        }

        if (preparedItems.length === 0 && !opts.isVoided) return null;

        const emb = opts.embalase ?? D(0);
        const srv = opts.service ?? D(0);
        const vDisc = opts.voucher ? opts.voucher.discount : D(0);
        const grandTotal = Prisma.Decimal.max(
          D(0),
          itemsSubtotal.add(emb).add(srv).sub(vDisc),
        ).toDecimalPlaces(2);

        const paymentsToCreate: {
          channelId: PaymentChannelId;
          label: string;
          amount: Prisma.Decimal;
          paymentDueDate: Date | null;
        }[] = [];

        if (opts.splitQris && grandTotal.gt(40000)) {
          const qrisPart = grandTotal.div(2).toDecimalPlaces(0);
          const cashPart = grandTotal.sub(qrisPart);
          paymentsToCreate.push(
            { channelId: PaymentChannelId.QRIS, label: "QRIS Statis/Dinamis", amount: qrisPart, paymentDueDate: null },
            { channelId: PaymentChannelId.PETTYCASH, label: "Uang Tunai", amount: cashPart, paymentDueDate: null },
          );
        } else if (opts.channel === PaymentChannelId.CREDIT) {
          paymentsToCreate.push({
            channelId: PaymentChannelId.CREDIT,
            label: "Piutang / Tempo",
            amount: grandTotal,
            paymentDueDate: new Date(saleDate.getTime() + 14 * 86_400_000),
          });
        } else {
          const labelMap: Record<PaymentChannelId, string> = {
            PETTYCASH: "Uang Tunai",
            QRIS: "QRIS Statis/Dinamis",
            BANK_TRANSFER: "Transfer Bank BCA",
            EDC: "Kartu Debit / EDC",
            CREDIT: "Piutang / Tempo",
          };
          paymentsToCreate.push({
            channelId: opts.channel,
            label: labelMap[opts.channel],
            amount: grandTotal,
            paymentDueDate: null,
          });
        }

        const saleInv = await tx.saleInvoice.create({
          data: {
            apotekId: apotek.id,
            warehouseId: warehouseMain.id,
            sessionId: sessId,
            sysInvoiceCode: code,
            accessCode: String(1000 + ((saleSeq * 137) % 8999)),
            customerId: opts.customerId ?? null,
            physicianId: opts.physicianId ?? null,
            priceEmbalase: emb,
            priceService: srv,
            voucherCode: opts.voucher?.code ?? null,
            voucherDiscount: vDisc,
            grandTotal,
            totalPayment: grandTotal,
            changeAmount: D(0),
            notes: "[SIM] Transaksi penjualan simulasi",
            createdByUserId: kasirUser.id,
            userCreatedAt: saleDate,
            isVoided: Boolean(opts.isVoided),
            voidedAt: opts.isVoided ? new Date(saleDate.getTime() + 1_800_000) : null,
            voidedNotes: opts.isVoided ? "[SIM] Salah input item oleh kasir" : null,
            createdAt: saleDate,
          },
        });

        let firstMeta: {
          firstItemId: string;
          firstProductId: string;
          firstBaseUnitId: string;
          firstLotId: string;
          firstSellPrice: Prisma.Decimal;
          firstUnitCost: Prisma.Decimal;
        } | null = null;

        let totalCogsInv = D(0);
        for (const pi of preparedItems) {
          totalCogsInv = totalCogsInv.add(pi.cogsTotal);
          const sItem = await tx.saleItem.create({
            data: {
              saleInvoiceId: saleInv.id,
              productId: pi.info.productId,
              packagingUnitId: pi.info.baseUnitId,
              priceSellTierId: pi.info.sellBaseTierId,
              prescriptionId: pi.prescriptionId ?? null,
              qty: pi.qty,
              baseQty: pi.qty,
              priceSell: pi.info.sellBasePrice,
              priceSellPerPackage: pi.info.sellBasePrice,
              subtotal: pi.subtotal,
              cogsTotal: pi.cogsTotal,
              taxId: pi.info.taxId,
              taxPercentage: pi.info.taxPercentage,
            },
          });

          for (const a of pi.allocs) {
            await tx.stockMutation.create({
              data: {
                apotekId: apotek.id,
                productId: pi.info.productId,
                warehouseId: warehouseMain.id,
                stockLotId: a.lot.id,
                mutationType: pi.prescriptionId
                  ? StockMutationType.PRESCRIPTION_OUT
                  : StockMutationType.SALE_OUT,
                qtyDelta: a.takeQty.neg(),
                unitCost: a.lot.unitCost,
                priceSell: pi.info.sellBasePrice,
                saleInvoiceId: saleInv.id,
                prescriptionId: pi.prescriptionId ?? null,
                notes: `[SIM] Penjualan ${code}`,
                createdAt: saleDate,
              },
            });

            if (!firstMeta) {
              firstMeta = {
                firstItemId: sItem.id,
                firstProductId: pi.info.productId,
                firstBaseUnitId: pi.info.baseUnitId,
                firstLotId: a.lot.id,
                firstSellPrice: pi.info.sellBasePrice,
                firstUnitCost: a.lot.unitCost,
              };
            }
          }
        }

        await tx.salePayment.createMany({
          data: paymentsToCreate.map((pm) => ({
            saleInvoiceId: saleInv.id,
            channelId: pm.channelId,
            label: pm.label,
            amount: pm.amount,
            paymentDueDate: pm.paymentDueDate,
          })),
        });

        if (!opts.isVoided) {
          for (const pm of paymentsToCreate) {
            if (pm.channelId === PaymentChannelId.PETTYCASH) {
              cashInflowByAccount["KAS-KASIR"] = cashInflowByAccount["KAS-KASIR"].add(pm.amount);
            } else if (pm.channelId === PaymentChannelId.QRIS) {
              cashInflowByAccount["EWALLET-QRIS"] = cashInflowByAccount["EWALLET-QRIS"].add(pm.amount);
            } else if (
              pm.channelId === PaymentChannelId.BANK_TRANSFER ||
              pm.channelId === PaymentChannelId.EDC
            ) {
              cashInflowByAccount["BANK-BCA"] = cashInflowByAccount["BANK-BCA"].add(pm.amount);
            }
          }

          await tx.ledgerEntry.createMany({
            data: [
              {
                apotekId: apotek.id,
                referenceType: LedgerReferenceType.SALE_INVOICE,
                saleInvoiceId: saleInv.id,
                accountPath:
                  opts.channel === PaymentChannelId.CREDIT
                    ? "asset/account-receivable"
                    : "asset/cash-and-bank",
                debit: grandTotal,
                credit: D(0),
                ownerId: "SIM",
                notes: `[SIM] Penerimaan ${code}`,
                userCreatedAt: saleDate,
              },
              {
                apotekId: apotek.id,
                referenceType: LedgerReferenceType.SALE_INVOICE,
                saleInvoiceId: saleInv.id,
                accountPath: "revenue/sales",
                debit: D(0),
                credit: grandTotal,
                ownerId: "SIM",
                notes: `[SIM] Pendapatan ${code}`,
                userCreatedAt: saleDate,
              },
              {
                apotekId: apotek.id,
                referenceType: LedgerReferenceType.SALE_INVOICE,
                saleInvoiceId: saleInv.id,
                accountPath: "expense/cogs",
                debit: totalCogsInv.toDecimalPlaces(2),
                credit: D(0),
                ownerId: "SIM",
                notes: `[SIM] HPP ${code}`,
                userCreatedAt: saleDate,
              },
              {
                apotekId: apotek.id,
                referenceType: LedgerReferenceType.SALE_INVOICE,
                saleInvoiceId: saleInv.id,
                accountPath: `asset/inventory/warehouse/${warehouseMain.id}`,
                debit: D(0),
                credit: totalCogsInv.toDecimalPlaces(2),
                ownerId: "SIM",
                notes: `[SIM] Pengurangan persediaan ${code}`,
                userCreatedAt: saleDate,
              },
            ],
          });

          if (opts.voucher) {
            await tx.voucherRedemption.create({
              data: {
                apotekId: apotek.id,
                voucherId: opts.voucher.id,
                saleInvoiceId: saleInv.id,
                customerId: opts.customerId ?? null,
                discountAmount: opts.voucher.discount,
                redeemedAt: saleDate,
              },
            });
          }
        }

        if (firstMeta) {
          const rec = {
            id: saleInv.id,
            code,
            daysBack: opts.daysBack,
            grandTotal,
            customerId: opts.customerId ?? null,
            isCredit: opts.channel === PaymentChannelId.CREDIT,
            ...firstMeta,
          };
          saleInvoicesCreated.push(rec);
          return rec;
        }
        return null;
      }

      // 11a. Transaksi penebusan 4 Resep CLOSED (termasuk Psikotropika & Narkotika untuk SIPNAP)
      for (const rx of closedRxList) {
        await createSimulatedSale({
          daysBack: rx.daysBack,
          hour: 12,
          minute: 15,
          customerId: rx.customerId,
          physicianId: rx.physicianId,
          channel: PaymentChannelId.QRIS,
          embalase: D("2000.00"),
          service: D("3000.00"),
          lines: rx.items.map((it) => ({
            sku: it.info.def.sku,
            qty: it.qty,
            prescriptionId: rx.id,
          })),
        });
      }

      // 11b. Penjualan rutin harian selama 30 hari terakhir (lebih padat di 7 hari terakhir agar grafik tren tajam)
      const channelsPool: PaymentChannelId[] = [
        PaymentChannelId.PETTYCASH,
        PaymentChannelId.QRIS,
        PaymentChannelId.PETTYCASH,
        PaymentChannelId.EDC,
        PaymentChannelId.BANK_TRANSFER,
        PaymentChannelId.QRIS,
      ];

      for (let d = 29; d >= 0; d--) {
        const txCountForDay = d === 0 ? 5 : d <= 6 ? 4 + (d % 2) : 1 + (d % 2);
        for (let k = 0; k < txCountForDay; k++) {
          const idx = (d * 5 + k * 3) % otcBasketPool.length;
          const idx2 = (idx + 4) % otcBasketPool.length;
          const sku1 = otcBasketPool[idx];
          const sku2 = otcBasketPool[idx2];
          const qty1 = d <= 6 ? 1 + ((k + d) % 2) : 1;
          const qty2 = 1;
          const isCreditTx =
            (d === 18 && k === 0) || (d === 9 && k === 1) || (d === 4 && k === 0);
          const customer =
            isCreditTx
              ? customers[5] // Klinik Sehat Sentosa / piutang B2B
              : k % 2 === 0
                ? customers[(d + k) % customers.length]
                : null;
          const voucherOpt =
            d === 5 && k === 0
              ? { id: vcrSehat.id, code: vcrSehat.code, discount: D("5000.00") }
              : d === 2 && k === 1
                ? { id: vcrMember.id, code: vcrMember.code, discount: D("15000.00") }
                : undefined;

          await createSimulatedSale({
            daysBack: d,
            hour: 9 + ((k * 2) % 11),
            minute: (12 + k * 17) % 58,
            customerId: customer?.id ?? null,
            channel: isCreditTx
              ? PaymentChannelId.CREDIT
              : channelsPool[(d + k) % channelsPool.length],
            splitQris: !isCreditTx && d % 5 === 0 && k === 1,
            voucher: voucherOpt,
            lines:
              k % 3 === 0
                ? [{ sku: sku1, qty: qty1 }]
                : [
                    { sku: sku1, qty: qty1 },
                    { sku: sku2, qty: qty2 },
                  ],
          });
        }
      }

      // 2 transaksi void contoh
      await createSimulatedSale({
        daysBack: 7,
        hour: 16,
        minute: 40,
        channel: PaymentChannelId.PETTYCASH,
        isVoided: true,
        lines: [{ sku: "OBT-PCM-500", qty: 1 }],
      });

      // 12. Operasi Pengendalian Stok: Pemusnahan ED, Stock Opname, Penyesuaian, Mutasi Antar-Gudang
      // 12a. Pemusnahan ED (2 riwayat pemusnahan dari lot kadaluarsa)
      const pastLot1 = allMainLots.find((l) => l.batchCode === "SIM-PCM-EDPAST");
      if (pastLot1 && pastLot1.qtyRemaining.gte(2)) {
        pastLot1.qtyRemaining = pastLot1.qtyRemaining.sub(2);
        const loss1 = pastLot1.unitCost.mul(2).toDecimalPlaces(2);
        await tx.expiredDisposal.create({
          data: {
            apotekId: apotek.id,
            code: "DSP-SIM-001",
            warehouseId: warehouseMain.id,
            productId: pastLot1.productId,
            stockLotId: pastLot1.id,
            batchCode: pastLot1.batchCode,
            expireDate: pastLot1.expireDate,
            qtyDisposed: D(2),
            unitCost: pastLot1.unitCost,
            totalLossValue: loss1,
            method: "Pembakaran / Pihak Ketiga Limbah B3 Medis",
            witnessName: "apt. Nugrah Ramadhani, S.Farm",
            notes: "[SIM] Pemusnahan sebagian batch ED lewat",
            disposedAt: daysAgo(5, 15, 0),
            createdByUserId: apotekerUser.id,
          },
        });
        await tx.stockMutation.create({
          data: {
            apotekId: apotek.id,
            productId: pastLot1.productId,
            warehouseId: warehouseMain.id,
            stockLotId: pastLot1.id,
            mutationType: StockMutationType.EXPIRED_DISPOSAL,
            qtyDelta: D(-2),
            unitCost: pastLot1.unitCost,
            notes: "[SIM] Pemusnahan ED DSP-SIM-001",
            createdAt: daysAgo(5, 15, 0),
          },
        });
      }

      // 12b. Stock Opname (1 COMPLETED, 1 DRAFT)
      const opnameLotA = allMainLots.find((l) => l.batchCode === "SIM-IBU-26A");
      const opnameLotB = allMainLots.find((l) => l.batchCode === "SIM-VITC-26A") ?? allMainLots.find((l) => l.batchCode === "SIM-VTC-26A");
      if (opnameLotA && opnameLotB) {
        const sysA = opnameLotA.qtyRemaining;
        const physA = sysA.sub(1);
        opnameLotA.qtyRemaining = physA;
        const diffValA = opnameLotA.unitCost.neg().toDecimalPlaces(2);

        const sysB = opnameLotB.qtyRemaining;
        const physB = sysB;

        await tx.stockOpname.create({
          data: {
            apotekId: apotek.id,
            code: "OPN-SIM-001",
            warehouseId: warehouseMain.id,
            rackLocationId: rackMap.get("bebas")!,
            status: StockOpnameStatus.COMPLETED,
            totalDiffValue: diffValA,
            notes: "[SIM] Stock opname berkala rak obat bebas",
            createdByUserId: apotekerUser.id,
            completedByUserId: apotekerUser.id,
            completedAt: daysAgo(10, 18, 0),
            createdAt: daysAgo(10, 16, 0),
            items: {
              create: [
                {
                  productId: opnameLotA.productId,
                  stockLotId: opnameLotA.id,
                  batchCode: opnameLotA.batchCode,
                  expireDate: opnameLotA.expireDate,
                  unitLabel: "Strip",
                  unitCost: opnameLotA.unitCost,
                  systemQty: sysA,
                  physicalQty: physA,
                  diffQty: D(-1),
                  diffValue: diffValA,
                  notes: "1 strip kemasan sobek",
                },
                {
                  productId: opnameLotB.productId,
                  stockLotId: opnameLotB.id,
                  batchCode: opnameLotB.batchCode,
                  expireDate: opnameLotB.expireDate,
                  unitLabel: "Strip",
                  unitCost: opnameLotB.unitCost,
                  systemQty: sysB,
                  physicalQty: physB,
                  diffQty: D(0),
                  diffValue: D(0),
                  notes: "Sesuai",
                },
              ],
            },
          },
        });
        await tx.stockMutation.create({
          data: {
            apotekId: apotek.id,
            productId: opnameLotA.productId,
            warehouseId: warehouseMain.id,
            stockLotId: opnameLotA.id,
            mutationType: StockMutationType.OPNAME_ADJUSTMENT,
            qtyDelta: D(-1),
            unitCost: opnameLotA.unitCost,
            notes: "[SIM] Selisih opname OPN-SIM-001",
            createdAt: daysAgo(10, 18, 0),
          },
        });

        await tx.stockOpname.create({
          data: {
            apotekId: apotek.id,
            code: "OPN-SIM-002",
            warehouseId: warehouseMain.id,
            rackLocationId: rackMap.get("keras")!,
            status: StockOpnameStatus.DRAFT,
            totalDiffValue: D(0),
            notes: "[SIM] Draft opname mingguan rak obat keras",
            createdByUserId: apotekerUser.id,
            createdAt: daysAgo(1, 17, 0),
          },
        });
      }

      // 12c. Penyesuaian Stok (Rusak / Sampel)
      const adjLot = allMainLots.find((l) => l.batchCode === "SIM-ANT-26A");
      if (adjLot && adjLot.qtyRemaining.gte(2)) {
        const before = adjLot.qtyRemaining;
        adjLot.qtyRemaining = before.sub(1);
        await tx.stockAdjustment.create({
          data: {
            apotekId: apotek.id,
            code: "ADJ-SIM-001",
            warehouseId: warehouseMain.id,
            reason: StockAdjustmentReason.PECAH,
            adjustmentDate: daysAgo(8, 14, 0),
            totalDiffValue: adjLot.unitCost.neg().toDecimalPlaces(2),
            notes: "[SIM] 1 botol pecah saat penataan rak sirup",
            createdByUserId: apotekerUser.id,
            items: {
              create: [
                {
                  productId: adjLot.productId,
                  stockLotId: adjLot.id,
                  batchCode: adjLot.batchCode,
                  expireDate: adjLot.expireDate,
                  unitLabel: "Botol",
                  unitCost: adjLot.unitCost,
                  qtyBefore: before,
                  qtyDelta: D(-1),
                  qtyAfter: adjLot.qtyRemaining,
                  diffValue: adjLot.unitCost.neg().toDecimalPlaces(2),
                },
              ],
            },
          },
        });
        await tx.stockMutation.create({
          data: {
            apotekId: apotek.id,
            productId: adjLot.productId,
            warehouseId: warehouseMain.id,
            stockLotId: adjLot.id,
            mutationType: StockMutationType.MANUAL_ADJUSTMENT,
            qtyDelta: D(-1),
            unitCost: adjLot.unitCost,
            notes: "[SIM] Penyesuaian pecah ADJ-SIM-001",
            createdAt: daysAgo(8, 14, 0),
          },
        });
      }

      // 12d. Mutasi Transfer Antar Gudang (Gudang Utama -> Etalase Depan)
      const trfLot = allMainLots.find((l) => l.batchCode === "SIM-PCM-26B");
      if (trfLot && trfLot.qtyRemaining.gte(10)) {
        const qtyMove = D(10);
        trfLot.qtyRemaining = trfLot.qtyRemaining.sub(qtyMove);
        const destLot = await tx.stockLot.create({
          data: {
            apotekId: apotek.id,
            productId: trfLot.productId,
            warehouseId: warehouseDisplay.id,
            ownerId: "SIM",
            batchCode: trfLot.batchCode,
            expireDate: trfLot.expireDate,
            unitCost: trfLot.unitCost,
            qtyInitial: qtyMove,
            qtyRemaining: qtyMove,
            suppliedAt: daysAgo(2, 15, 0),
          },
        });
        await tx.stockTransfer.create({
          data: {
            apotekId: apotek.id,
            code: "TRF-SIM-001",
            fromWarehouseId: warehouseMain.id,
            toWarehouseId: warehouseDisplay.id,
            status: StockTransferStatus.COMPLETED,
            transferDate: daysAgo(2, 15, 0),
            totalValue: trfLot.unitCost.mul(qtyMove).toDecimalPlaces(2),
            notes: "[SIM] Pengisian stok etalase depan",
            createdByUserId: apotekerUser.id,
            completedAt: daysAgo(2, 15, 10),
            items: {
              create: [
                {
                  productId: trfLot.productId,
                  sourceStockLotId: trfLot.id,
                  targetStockLotId: destLot.id,
                  packagingUnitId: pcmInfo.baseUnitId,
                  batchCode: trfLot.batchCode,
                  expireDate: trfLot.expireDate,
                  qty: qtyMove,
                  baseQty: qtyMove,
                  unitCost: trfLot.unitCost,
                  subtotalValue: trfLot.unitCost.mul(qtyMove).toDecimalPlaces(2),
                },
              ],
            },
          },
        });
        await tx.stockMutation.createMany({
          data: [
            {
              apotekId: apotek.id,
              productId: trfLot.productId,
              warehouseId: warehouseMain.id,
              stockLotId: trfLot.id,
              mutationType: StockMutationType.TRANSFER_OUT,
              qtyDelta: qtyMove.neg(),
              unitCost: trfLot.unitCost,
              notes: "[SIM] Mutasi keluar TRF-SIM-001",
              createdAt: daysAgo(2, 15, 0),
            },
            {
              apotekId: apotek.id,
              productId: trfLot.productId,
              warehouseId: warehouseDisplay.id,
              stockLotId: destLot.id,
              mutationType: StockMutationType.TRANSFER_IN,
              qtyDelta: qtyMove,
              unitCost: trfLot.unitCost,
              notes: "[SIM] Mutasi masuk TRF-SIM-001",
              createdAt: daysAgo(2, 15, 0),
            },
          ],
        });
      }

      // Simpan semua sisa StockLot Gudang Utama setelah seluruh alokasi FEFO & opname
      await persistLotAllocations();

      // 13. Retur Pembelian, Retur Penjualan, Antrean Tunda POS & Penjualan Tertolak
      const retPurchaseRef = purchaseInvoicesCreated[0];
      await tx.purchaseReturn.create({
        data: {
          apotekId: apotek.id,
          code: "PR-SIM-001",
          purchaseInvoiceId: retPurchaseRef.id,
          supplierId: retPurchaseRef.supplierId,
          warehouseId: warehouseMain.id,
          returnDate: daysAgo(17, 11, 0),
          settlementType: ReturnSettlementType.CREDIT_NOTE,
          totalValue: retPurchaseRef.firstUnitCost.mul(2).toDecimalPlaces(2),
          notes: "[SIM] Kemasan box penyok saat ekspedisi",
          createdByUserId: apotekerUser.id,
          items: {
            create: [
              {
                purchaseInvoiceItemId: retPurchaseRef.firstItemId,
                productId: retPurchaseRef.firstProductId,
                stockLotId: retPurchaseRef.firstLotId,
                packagingUnitId: retPurchaseRef.firstBaseUnitId,
                qty: D(2),
                baseQty: D(2),
                unitCost: retPurchaseRef.firstUnitCost,
                subtotal: retPurchaseRef.firstUnitCost.mul(2).toDecimalPlaces(2),
                reason: "Kemasan luar rusak",
              },
            ],
          },
        },
      });

      const retSaleRef = saleInvoicesCreated.find((s) => s.daysBack >= 3 && s.daysBack <= 10);
      if (retSaleRef) {
        await tx.saleReturn.create({
          data: {
            apotekId: apotek.id,
            code: "SR-SIM-001",
            saleInvoiceId: retSaleRef.id,
            warehouseId: warehouseMain.id,
            customerId: retSaleRef.customerId,
            returnDate: daysAgo(2, 16, 0),
            settlementType: ReturnSettlementType.CASH,
            totalRefund: retSaleRef.firstSellPrice,
            totalCogs: retSaleRef.firstUnitCost,
            notes: "[SIM] Pasien batal menggunakan item tambahan",
            createdByUserId: kasirUser.id,
            items: {
              create: [
                {
                  saleItemId: retSaleRef.firstItemId,
                  productId: retSaleRef.firstProductId,
                  stockLotId: retSaleRef.firstLotId,
                  packagingUnitId: retSaleRef.firstBaseUnitId,
                  qty: D(1),
                  baseQty: D(1),
                  unitSellPrice: retSaleRef.firstSellPrice,
                  subtotalRefund: retSaleRef.firstSellPrice,
                  cogsTotal: retSaleRef.firstUnitCost,
                  reason: "Salah takaran beli oleh keluarga pasien",
                },
              ],
            },
          },
        });
      }

      // 2 Antrean Tunda POS aktif (format payload sesuai kasir-pos.tsx)
      await tx.heldSaleCart.createMany({
        data: [
          {
            apotekId: apotek.id,
            warehouseId: warehouseMain.id,
            sessionId: activeSession.id,
            code: "HLD-SIM-001",
            label: "Ibu Dewi — Ambil ATM sebentar",
            customerId: customers[3].id,
            payload: {
              cart: [
                {
                  key: `${vitCInfo.productId}:${vitCInfo.baseUnitId}`,
                  productId: vitCInfo.productId,
                  packagingUnitId: vitCInfo.baseUnitId,
                  qty: "2",
                  discountPerPackage: "0",
                },
                {
                  key: `${pcmInfo.productId}:${pcmInfo.baseUnitId}`,
                  productId: pcmInfo.productId,
                  packagingUnitId: pcmInfo.baseUnitId,
                  qty: "1",
                  discountPerPackage: "0",
                },
              ],
              selectedBundles: [],
              selectedRxIds: [],
              voucherCode: "",
              discountType: DiscountType.FIXED,
              discountPercentage: "0",
              priceDiscount: "0",
              priceShipping: "0",
              priceEmbalase: "0",
              priceService: "0",
              notes: "Titip antrean kasir",
            },
            grandTotalPreview: vitCInfo.sellBasePrice.mul(2).add(pcmInfo.sellBasePrice),
            itemCount: 2,
            createdByUserId: kasirUser.id,
          },
          {
            apotekId: apotek.id,
            warehouseId: warehouseMain.id,
            sessionId: activeSession.id,
            code: "HLD-SIM-002",
            label: "Pak Budi — Tunggu Racikan",
            customerId: customers[0].id,
            payload: {
              cart: [
                {
                  key: `${maskInfo.productId}:${maskInfo.baseUnitId}`,
                  productId: maskInfo.productId,
                  packagingUnitId: maskInfo.baseUnitId,
                  qty: "1",
                  discountPerPackage: "0",
                },
              ],
              selectedBundles: [],
              selectedRxIds: [],
              voucherCode: "",
              discountType: DiscountType.FIXED,
              discountPercentage: "0",
              priceDiscount: "0",
              priceShipping: "0",
              priceEmbalase: "0",
              priceService: "0",
              notes: "Menunggu konfirmasi apoteker",
            },
            grandTotalPreview: maskInfo.sellBasePrice,
            itemCount: 1,
            createdByUserId: kasirUser.id,
          },
        ],
      });

      // 5 Catatan Penjualan Tertolak (Lost Sales)
      const glovesInfo = productBySku.get("SIM-ALK-GLOVES")!;
      const stickInfo = productBySku.get("SIM-ALK-STICK")!;
      await tx.lostSale.createMany({
        data: [
          {
            apotekId: apotek.id,
            code: "LS-SIM-001",
            productId: glovesInfo.productId,
            productName: glovesInfo.def.name,
            packagingLabel: "Box",
            requestedQty: D(4),
            estimatedUnitPrice: glovesInfo.sellBasePrice,
            estimatedPotentialValue: glovesInfo.sellBasePrice.mul(4),
            reason: LostSaleReason.OUT_OF_STOCK,
            customerId: customers[5].id,
            notes: "[SIM] Stok habis, belum datang PO-SIM-004",
            occurredAt: daysAgo(4, 10, 30),
            createdByUserId: kasirUser.id,
          },
          {
            apotekId: apotek.id,
            code: "LS-SIM-002",
            productId: stickInfo.productId,
            productName: stickInfo.def.name,
            packagingLabel: "Box",
            requestedQty: D(2),
            estimatedUnitPrice: stickInfo.sellBasePrice,
            estimatedPotentialValue: stickInfo.sellBasePrice.mul(2),
            reason: LostSaleReason.OUT_OF_STOCK,
            notes: "[SIM] Pasien butuh cepat hari ini",
            occurredAt: daysAgo(2, 14, 15),
            createdByUserId: kasirUser.id,
          },
          {
            apotekId: apotek.id,
            code: "LS-SIM-003",
            productName: "Tensimeter Digital Omron HEM-7120",
            packagingLabel: "Unit",
            requestedQty: D(1),
            estimatedUnitPrice: D("650000.00"),
            estimatedPotentialValue: D("650000.00"),
            reason: LostSaleReason.NOT_AVAILABLE,
            notes: "[SIM] Produk alkes belum terdaftar di katalog",
            occurredAt: daysAgo(6, 17, 0),
            createdByUserId: kasirUser.id,
          },
          {
            apotekId: apotek.id,
            code: "LS-SIM-004",
            productId: productBySku.get("SIM-OBT-CEF500")!.productId,
            productName: "Cefixime 100mg Kapsul",
            packagingLabel: "Strip",
            requestedQty: D(6),
            estimatedUnitPrice: D("24500.00"),
            estimatedPotentialValue: D("147000.00"),
            reason: LostSaleReason.OUT_OF_STOCK,
            notes: "[SIM] Sisa stok di rak tidak mencukupi permintaan resep klinik",
            occurredAt: daysAgo(1, 11, 45),
            createdByUserId: apotekerUser.id,
          },
          {
            apotekId: apotek.id,
            code: "LS-SIM-005",
            productName: "Insulin Pen Lantus Solostar",
            packagingLabel: "Pen",
            requestedQty: D(2),
            estimatedUnitPrice: D("195000.00"),
            estimatedPotentialValue: D("390000.00"),
            reason: LostSaleReason.NOT_AVAILABLE,
            notes: "[SIM] Belum tersedia cold-chain insulin",
            occurredAt: daysAgo(12, 16, 20),
            createdByUserId: apotekerUser.id,
          },
        ],
      });

      // 14. Keuangan: Pembayaran Utang PBF, Pembayaran Piutang & Buku Kas 1 Bulan
      const bankAcc = cashAccMap.get("BANK-BCA")!;
      const kasKasir = cashAccMap.get("KAS-KASIR")!;
      const qrisAcc = cashAccMap.get("EWALLET-QRIS")!;
      const brankasAcc = cashAccMap.get("KAS-BRANKAS")!;

      const partialPin = purchaseInvoicesCreated.find((p) => p.paidPartialAmount);
      if (partialPin) {
        const amt = D(partialPin.paidPartialAmount!);
        const pp = await tx.payablePayment.create({
          data: {
            apotekId: apotek.id,
            code: "PAY-SIM-001",
            purchaseInvoiceId: partialPin.id,
            supplierId: partialPin.supplierId,
            cashAccountId: bankAcc.id,
            paymentDate: daysAgo(7, 13, 0),
            amount: amt,
            paymentMethod: PaymentMethod.TRANSFER,
            referenceNo: "TRF-BCA-882104",
            notes: "[SIM] Cicilan termin 1 faktur PBF",
            createdByUserId: adminUser.id,
          },
        });
        bankAcc.balance = bankAcc.balance.sub(amt);
        await tx.cashTransaction.create({
          data: {
            apotekId: apotek.id,
            code: "KAS-SIM-PAY1",
            cashAccountId: bankAcc.id,
            transactionType: CashTransactionType.OUT,
            category: CashTransactionCategory.PAYABLE_PAYMENT,
            amount: amt,
            mdrFee: D(0),
            netAmount: amt,
            balanceAfter: bankAcc.balance,
            transactionDate: daysAgo(7, 13, 0),
            description: `Pelunasan sebagian utang ${partialPin.code}`,
            referenceCode: "PAY-SIM-001",
            purchaseInvoiceId: partialPin.id,
            payablePaymentId: pp.id,
            createdByUserId: adminUser.id,
          },
        });
      }

      // Pembayaran piutang sebagian pada salah satu faktur kredit
      const creditSales = saleInvoicesCreated.filter((s) => s.isCredit);
      if (creditSales.length > 0 && creditSales[0].customerId) {
        const cs = creditSales[0];
        const custId = cs.customerId!;
        const payAmt = cs.grandTotal.div(2).toDecimalPlaces(0);
        const rp = await tx.receivablePayment.create({
          data: {
            apotekId: apotek.id,
            code: "RCV-SIM-001",
            saleInvoiceId: cs.id,
            customerId: custId,
            cashAccountId: bankAcc.id,
            paymentDate: daysAgo(3, 14, 0),
            amount: payAmt,
            channelId: PaymentChannelId.BANK_TRANSFER,
            referenceNo: "IN-KLINIK-901",
            notes: "[SIM] Pembayaran termin klinik",
            createdByUserId: adminUser.id,
          },
        });
        bankAcc.balance = bankAcc.balance.add(payAmt);
        await tx.cashTransaction.create({
          data: {
            apotekId: apotek.id,
            code: "KAS-SIM-RCV1",
            cashAccountId: bankAcc.id,
            transactionType: CashTransactionType.IN,
            category: CashTransactionCategory.RECEIVABLE_PAYMENT,
            amount: payAmt,
            mdrFee: D(0),
            netAmount: payAmt,
            balanceAfter: bankAcc.balance,
            transactionDate: daysAgo(3, 14, 0),
            description: `Penerimaan piutang ${cs.code}`,
            referenceCode: "RCV-SIM-001",
            saleInvoiceId: cs.id,
            receivablePaymentId: rp.id,
            createdByUserId: adminUser.id,
          },
        });
      }

      // Rekap masuk kas dari penjualan & biaya operasional rutin apotek selama 1 bulan
      const kasEntries: {
        code: string;
        acc: { id: string; balance: Prisma.Decimal };
        type: CashTransactionType;
        cat: CashTransactionCategory;
        amount: Prisma.Decimal;
        daysBack: number;
        desc: string;
        expenseCat?: string;
      }[] = [
        {
          code: "KAS-SIM-001",
          acc: kasKasir,
          type: CashTransactionType.IN,
          cat: CashTransactionCategory.SALES_RECEIPT,
          amount: cashInflowByAccount["KAS-KASIR"].gt(0) ? cashInflowByAccount["KAS-KASIR"] : D("2450000.00"),
          daysBack: 2,
          desc: "[SIM] Rekap setoran penjualan tunai POS",
        },
        {
          code: "KAS-SIM-002",
          acc: qrisAcc,
          type: CashTransactionType.IN,
          cat: CashTransactionCategory.SALES_RECEIPT,
          amount: cashInflowByAccount["EWALLET-QRIS"].gt(0) ? cashInflowByAccount["EWALLET-QRIS"] : D("1850000.00"),
          daysBack: 1,
          desc: "[SIM] Rekap penerimaan penjualan QRIS",
        },
        {
          code: "KAS-SIM-003",
          acc: bankAcc,
          type: CashTransactionType.IN,
          cat: CashTransactionCategory.SALES_RECEIPT,
          amount: cashInflowByAccount["BANK-BCA"].gt(0) ? cashInflowByAccount["BANK-BCA"] : D("2150000.00"),
          daysBack: 1,
          desc: "[SIM] Rekap transfer & EDC penjualan POS",
        },
        {
          code: "KAS-SIM-004",
          acc: bankAcc,
          type: CashTransactionType.OUT,
          cat: CashTransactionCategory.OPERATING_EXPENSE,
          amount: D("850000.00"),
          daysBack: 22,
          desc: "Pembayaran tagihan listrik & internet apotek",
          expenseCat: "Utilitas",
        },
        {
          code: "KAS-SIM-005",
          acc: kasKasir,
          type: CashTransactionType.OUT,
          cat: CashTransactionCategory.OPERATING_EXPENSE,
          amount: D("320000.00"),
          daysBack: 16,
          desc: "Pembelian plastik obat, klip puyer & kertas thermal 80mm",
          expenseCat: "Perlengkapan",
        },
        {
          code: "KAS-SIM-006",
          acc: bankAcc,
          type: CashTransactionType.OUT,
          cat: CashTransactionCategory.OPERATING_EXPENSE,
          amount: D("7500000.00"),
          daysBack: 5,
          desc: "Gaji bulanan APJ & staf kasir apotek",
          expenseCat: "Gaji & SDM",
        },
        {
          code: "KAS-SIM-007",
          acc: brankasAcc,
          type: CashTransactionType.OUT,
          cat: CashTransactionCategory.OPERATING_EXPENSE,
          amount: D("450000.00"),
          daysBack: 4,
          desc: "Biaya pengangkutan limbah medis & pemusnahan ED",
          expenseCat: "Kepatuhan & Lingkungan",
        },
      ];

      for (const ke of kasEntries) {
        ke.acc.balance =
          ke.type === CashTransactionType.IN
            ? ke.acc.balance.add(ke.amount)
            : ke.acc.balance.sub(ke.amount);
        await tx.cashTransaction.create({
          data: {
            apotekId: apotek.id,
            code: ke.code,
            cashAccountId: ke.acc.id,
            transactionType: ke.type,
            category: ke.cat,
            amount: ke.amount,
            mdrFee: D(0),
            netAmount: ke.amount,
            balanceAfter: ke.acc.balance,
            transactionDate: daysAgo(ke.daysBack, 17, 30),
            description: ke.desc,
            expenseCategory: ke.expenseCat ?? null,
            createdByUserId: adminUser.id,
          },
        });
      }

      // Perbarui saldo akhir seluruh CashAccount
      for (const acc of [kasKasir, brankasAcc, bankAcc, qrisAcc]) {
        await tx.cashAccount.update({
          where: { id: acc.id },
          data: { currentBalance: acc.balance },
        });
      }

      // 15. Audit Log Aktivitas Sensitif
      const auditEntries: { action: AuditAction; entityType: string; summary: string; daysBack: number }[] = [
        { action: AuditAction.AUTH_LOGIN, entityType: "AuthSession", summary: "[SIM] Login pemilik apotek berhasil", daysBack: 28 },
        { action: AuditAction.PRICING_BULK_UPDATE, entityType: "PriceSellTier", summary: "[SIM] Penyesuaian margin harga kategori antibiotik", daysBack: 20 },
        { action: AuditAction.STOCK_ADJUSTMENT, entityType: "StockAdjustment", summary: "[SIM] Pencatatan barang pecah ADJ-SIM-001", daysBack: 8 },
        { action: AuditAction.SALE_VOID, entityType: "SaleInvoice", summary: "[SIM] Pembatalan struk kesalahan input kasir", daysBack: 7 },
        { action: AuditAction.EXPIRED_DISPOSAL, entityType: "ExpiredDisposal", summary: "[SIM] Berita acara pemusnahan batch ED DSP-SIM-001", daysBack: 5 },
      ];
      await tx.auditLog.createMany({
        data: auditEntries.map((ae) => ({
          apotekId: apotek.id,
          userId: adminUser.id,
          userEmail: adminUser.email,
          userRole: "OWNER",
          action: ae.action,
          entityType: ae.entityType,
          summary: ae.summary,
          createdAt: daysAgo(ae.daysBack, 16, 0),
        })),
      });

      return {
        apotek: apotek.code,
        products: productInfos.length,
        suppliers: suppliers.length,
        physicians: physicians.length,
        customers: customers.length,
        purchaseOrders: poSpecs.length,
        purchaseInvoices: purchaseInvoicesCreated.length,
        prescriptionsClosed: closedRxList.length,
        prescriptionsOpen: openRxSpecs.length,
        saleInvoices: saleInvoicesCreated.length,
        cashAccounts: cashAccMap.size,
      };
    },
    { maxWait: 15_000, timeout: 90_000 },
  );

  console.log("Simulasi data apotek 1 bulan selesai:", JSON.stringify(summary, null, 2));
}

main()
  .catch((error) => {
    console.error("Simulasi gagal:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
