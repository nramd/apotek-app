import "dotenv/config";
import {
  ApotekRole,
  DrugClassification,
  PriceChannel,
  PriceSellType,
  Prisma,
  PrismaClient,
  StockMutationType,
} from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";

const prisma = new PrismaClient();

type SeedPackagingUnitInput = {
  code: string;
  label: string;
  isDefault: boolean;
  isBpomReportingUnit: boolean;
  dividend: string;
  divisor: string;
};

type SeedPriceTierInput = {
  unitCode: string;
  channel: PriceChannel;
  value: string;
  minQty: number | null;
  notes: string;
};

type SeedProductInput = {
  sku: string;
  barcode: string;
  name: string;
  productType: string;
  manufacturer: string;
  sediaan: string;
  zatAktif: string;
  drugClassification: DrugClassification;
  isPrescriptionRequired: boolean;
  rackLocationId: string;
  taxId: string;
  categoryId: string;
  priceBuyRef: string;
  priceHet: string;
  stockMinimum: number;
  stockMaximum: number;
  packagingUnits: SeedPackagingUnitInput[];
  priceTiers: SeedPriceTierInput[];
  initialLot: {
    batchCode: string;
    expireDate: Date;
    unitCost: string;
    qtyInitial: string;
    suppliedAt: Date;
  };
};

/**
 * Mengisi produk, kategori, multi-satuan, tier harga jual, dan lot stok awal secara idempoten.
 * Lot awal hanya dibuat jika kombinasi (apotek, produk, gudang, batchCode) belum ada.
 */
async function upsertProductWithInitialLot(
  tx: Prisma.TransactionClient,
  apotekId: string,
  warehouseId: string,
  input: SeedProductInput,
) {
  const product = await tx.product.upsert({
    where: {
      apotekId_sku: {
        apotekId,
        sku: input.sku,
      },
    },
    update: {
      barcode: input.barcode,
      name: input.name,
      productType: input.productType,
      manufacturer: input.manufacturer,
      sediaan: input.sediaan,
      zatAktif: input.zatAktif,
      drugClassification: input.drugClassification,
      isPrescriptionRequired: input.isPrescriptionRequired,
      rackLocationId: input.rackLocationId,
      taxId: input.taxId,
      priceBuyRef: new Prisma.Decimal(input.priceBuyRef),
      priceHet: new Prisma.Decimal(input.priceHet),
      priceSellType: PriceSellType.AUTOMATIC,
      stockMinimum: input.stockMinimum,
      stockMaximum: input.stockMaximum,
      allowedToSell: true,
      displayInCatalog: true,
      deletedAt: null,
    },
    create: {
      apotekId,
      sku: input.sku,
      barcode: input.barcode,
      name: input.name,
      productType: input.productType,
      manufacturer: input.manufacturer,
      sediaan: input.sediaan,
      zatAktif: input.zatAktif,
      drugClassification: input.drugClassification,
      isPrescriptionRequired: input.isPrescriptionRequired,
      rackLocationId: input.rackLocationId,
      taxId: input.taxId,
      priceBuyRef: new Prisma.Decimal(input.priceBuyRef),
      priceHet: new Prisma.Decimal(input.priceHet),
      priceSellType: PriceSellType.AUTOMATIC,
      stockMinimum: input.stockMinimum,
      stockMaximum: input.stockMaximum,
      allowedToSell: true,
      displayInCatalog: true,
    },
  });

  await tx.productCategory.upsert({
    where: {
      productId_categoryId: {
        productId: product.id,
        categoryId: input.categoryId,
      },
    },
    update: {},
    create: {
      productId: product.id,
      categoryId: input.categoryId,
    },
  });

  const unitsByCode = new Map<string, string>();
  for (const unit of input.packagingUnits) {
    const savedUnit = await tx.packagingUnit.upsert({
      where: {
        productId_code: {
          productId: product.id,
          code: unit.code,
        },
      },
      update: {
        label: unit.label,
        isDefault: unit.isDefault,
        isBpomReportingUnit: unit.isBpomReportingUnit,
        dividend: new Prisma.Decimal(unit.dividend),
        divisor: new Prisma.Decimal(unit.divisor),
      },
      create: {
        productId: product.id,
        code: unit.code,
        label: unit.label,
        isDefault: unit.isDefault,
        isBpomReportingUnit: unit.isBpomReportingUnit,
        dividend: new Prisma.Decimal(unit.dividend),
        divisor: new Prisma.Decimal(unit.divisor),
      },
    });
    unitsByCode.set(unit.code, savedUnit.id);
  }

  for (const tier of input.priceTiers) {
    const packagingUnitId = unitsByCode.get(tier.unitCode) ?? null;
    const existingTier = await tx.priceSellTier.findFirst({
      where: {
        productId: product.id,
        packagingUnitId,
        channel: tier.channel,
        minQty: tier.minQty,
        membershipCode: null,
      },
    });

    if (existingTier) {
      await tx.priceSellTier.update({
        where: { id: existingTier.id },
        data: {
          value: new Prisma.Decimal(tier.value),
          notes: tier.notes,
        },
      });
    } else {
      await tx.priceSellTier.create({
        data: {
          productId: product.id,
          packagingUnitId,
          channel: tier.channel,
          value: new Prisma.Decimal(tier.value),
          minQty: tier.minQty,
          notes: tier.notes,
        },
      });
    }
  }

  const existingLot = await tx.stockLot.findFirst({
    where: {
      apotekId,
      productId: product.id,
      warehouseId,
      batchCode: input.initialLot.batchCode,
    },
  });

  if (!existingLot) {
    const qtyInitial = new Prisma.Decimal(input.initialLot.qtyInitial);
    const unitCost = new Prisma.Decimal(input.initialLot.unitCost);

    const createdLot = await tx.stockLot.create({
      data: {
        apotekId,
        productId: product.id,
        warehouseId,
        batchCode: input.initialLot.batchCode,
        expireDate: input.initialLot.expireDate,
        unitCost,
        qtyInitial,
        qtyRemaining: qtyInitial,
        suppliedAt: input.initialLot.suppliedAt,
      },
    });

    await tx.stockMutation.create({
      data: {
        apotekId,
        productId: product.id,
        warehouseId,
        stockLotId: createdLot.id,
        mutationType: StockMutationType.OPNAME_ADJUSTMENT,
        qtyDelta: qtyInitial,
        unitCost,
        notes: `Stok awal seed (${input.name})`,
      },
    });
  }

  return product;
}

async function main() {
  const result = await prisma.$transaction(async (tx) => {
    // 1. Apotek Default & Profil Legalitas
    const apotek = await tx.apotek.upsert({
      where: { code: "APT-001" },
      update: {
        name: "Apotek Utama",
        timezone: "+07:00",
      },
      create: {
        code: "APT-001",
        name: "Apotek Utama",
        timezone: "+07:00",
      },
    });

    await tx.apotekProfile.upsert({
      where: { apotekId: apotek.id },
      update: {},
      create: {
        apotekId: apotek.id,
        phone: "021-5550101",
        email: "apotek.utama@contoh.id",
        address: "Jl. Kesehatan Raya No. 10",
        province: "DKI Jakarta",
        regency: "Jakarta Selatan",
        operatingHours: "Senin - Minggu, 08:00 - 21:00 WIB",
        apjName: "apt. Nugrah Ramadhani, S.Farm",
        apjSipaNumber: "SIPA-1992/APT-001/2026",
        siaNumber: "SIA-001/APT-JKT/2026",
        saleCodePrefix: "SIN",
        purchaseCodePrefix: "PIN",
        receiptHeader: "APOTEK UTAMA\nJl. Kesehatan Raya No. 10",
        receiptFooter: "Terima kasih. Semoga lekas sembuh.\nBarang yang sudah dibeli tidak dapat ditukar kecuali ada kesalahan penyerahan.",
        receiptPaperSize: "80mm",
        etiquetteFooter: "Harap diminum sesuai anjuran dokter/apoteker.",
      },
    });

    const defaultUnits = [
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
      { code: "key_ampul", label: "Ampul" },
      { code: "key_pot", label: "Pot" },
    ];
    for (const unit of defaultUnits) {
      await tx.unitCatalog.upsert({
        where: {
          apotekId_code: { apotekId: apotek.id, code: unit.code },
        },
        update: { label: unit.label, isActive: true },
        create: {
          apotekId: apotek.id,
          code: unit.code,
          label: unit.label,
          isActive: true,
        },
      });
    }

    const defaultCustomerCategories = [
      {
        code: "UMUM",
        name: "Pasien Umum",
        defaultDiscountPercent: "0.00",
        notes: "Kategori pelanggan reguler tanpa diskon otomatis",
      },
      {
        code: "MEMBER",
        name: "Member Apotek",
        defaultDiscountPercent: "5.00",
        notes: "Member reguler apotek",
      },
      {
        code: "VIP",
        name: "Member VIP",
        defaultDiscountPercent: "10.00",
        notes: "Pelanggan prioritas / klinik rekanan",
      },
    ];
    for (const cc of defaultCustomerCategories) {
      await tx.customerCategory.upsert({
        where: {
          apotekId_code: { apotekId: apotek.id, code: cc.code },
        },
        update: {
          name: cc.name,
          defaultDiscountPercent: new Prisma.Decimal(cc.defaultDiscountPercent),
          notes: cc.notes,
          isActive: true,
        },
        create: {
          apotekId: apotek.id,
          code: cc.code,
          name: cc.name,
          defaultDiscountPercent: new Prisma.Decimal(cc.defaultDiscountPercent),
          notes: cc.notes,
          isActive: true,
        },
      });
    }

    // 2. Gudang Utama & 2 Rak
    const warehouse = await tx.warehouse.upsert({
      where: {
        apotekId_name: {
          apotekId: apotek.id,
          name: "Gudang Utama",
        },
      },
      update: {
        code: "GDG-UTAMA",
        isDefault: true,
        isActive: true,
      },
      create: {
        apotekId: apotek.id,
        code: "GDG-UTAMA",
        name: "Gudang Utama",
        isDefault: true,
        isActive: true,
      },
    });

    const rakObatBebas = await tx.rackLocation.upsert({
      where: {
        warehouseId_code: {
          warehouseId: warehouse.id,
          code: "rak_obat_bebas",
        },
      },
      update: { name: "Rak Obat Bebas" },
      create: {
        warehouseId: warehouse.id,
        code: "rak_obat_bebas",
        name: "Rak Obat Bebas",
      },
    });

    const rakObatKeras = await tx.rackLocation.upsert({
      where: {
        warehouseId_code: {
          warehouseId: warehouse.id,
          code: "rak_obat_keras",
        },
      },
      update: { name: "Rak Obat Keras" },
      create: {
        warehouseId: warehouse.id,
        code: "rak_obat_keras",
        name: "Rak Obat Keras",
      },
    });

    // 3. Master Pajak (PPN 11% & Tanpa Pajak 0%)
    const taxPpn = await tx.tax.upsert({
      where: {
        apotekId_code: {
          apotekId: apotek.id,
          code: "ppn",
        },
      },
      update: {
        label: "PPN 11%",
        percentage: new Prisma.Decimal("11.00"),
        accountPathForSales:
          "liability/smooth-liability/tax-payable/tax-payable-ppn",
        accountPathForPurchase:
          "liability/smooth-liability/tax-payable/tax-payable-ppn",
        notes: "Pajak Pertambahan Nilai 11%",
        isActive: true,
        deletedAt: null,
      },
      create: {
        apotekId: apotek.id,
        code: "ppn",
        label: "PPN 11%",
        percentage: new Prisma.Decimal("11.00"),
        accountPathForSales:
          "liability/smooth-liability/tax-payable/tax-payable-ppn",
        accountPathForPurchase:
          "liability/smooth-liability/tax-payable/tax-payable-ppn",
        notes: "Pajak Pertambahan Nilai 11%",
        isActive: true,
      },
    });

    const taxNone = await tx.tax.upsert({
      where: {
        apotekId_code: {
          apotekId: apotek.id,
          code: "none",
        },
      },
      update: {
        label: "Tanpa Pajak 0%",
        percentage: new Prisma.Decimal("0.00"),
        notes: "Bebas / Tanpa Pajak 0%",
        isActive: true,
        deletedAt: null,
      },
      create: {
        apotekId: apotek.id,
        code: "none",
        label: "Tanpa Pajak 0%",
        percentage: new Prisma.Decimal("0.00"),
        notes: "Bebas / Tanpa Pajak 0%",
        isActive: true,
      },
    });

    // 4. Sesi Kasir Aktif (B261128-01)
    const cashierSession = await tx.cashierSession.upsert({
      where: {
        apotekId_code: {
          apotekId: apotek.id,
          code: "B261128-01",
        },
      },
      update: {
        isClosed: false,
        closedAt: null,
      },
      create: {
        apotekId: apotek.id,
        code: "B261128-01",
        openedById: "seed-cashier-01",
        isClosed: false,
      },
    });

    // 5. Kategori Awal
    const catAnalgesik = await tx.category.upsert({
      where: {
        apotekId_name: {
          apotekId: apotek.id,
          name: "Analgesik & Antipiretik",
        },
      },
      update: {},
      create: {
        apotekId: apotek.id,
        name: "Analgesik & Antipiretik",
      },
    });

    const catAntibiotik = await tx.category.upsert({
      where: {
        apotekId_name: {
          apotekId: apotek.id,
          name: "Antibiotik",
        },
      },
      update: {},
      create: {
        apotekId: apotek.id,
        name: "Antibiotik",
      },
    });

    // 6. 2 Contoh Produk Awal + Multi-Satuan + StockLot Awal
    const seedProducts: SeedProductInput[] = [
      {
        sku: "OBT-PCM-500",
        barcode: "8991234560011",
        name: "Paracetamol 500mg",
        productType: "Obat",
        manufacturer: "AFI Farma",
        sediaan: "Tablet 500mg",
        zatAktif: "Paracetamol",
        drugClassification: DrugClassification.BIASA,
        isPrescriptionRequired: false,
        rackLocationId: rakObatBebas.id,
        taxId: taxPpn.id,
        categoryId: catAnalgesik.id,
        priceBuyRef: "1000.00",
        priceHet: "2500.00",
        stockMinimum: 10,
        stockMaximum: 100,
        packagingUnits: [
          {
            code: "key_strip",
            label: "Strip",
            isDefault: true,
            isBpomReportingUnit: true,
            dividend: "1.000000",
            divisor: "1.000000",
          },
          {
            code: "key_box",
            label: "Box",
            isDefault: false,
            isBpomReportingUnit: false,
            dividend: "10.000000",
            divisor: "1.000000",
          },
        ],
        priceTiers: [
          {
            unitCode: "key_strip",
            channel: PriceChannel.OFFLINE,
            value: "2500.00",
            minQty: null,
            notes: "Harga eceran dasar per Strip",
          },
          {
            unitCode: "key_strip",
            channel: PriceChannel.OFFLINE,
            value: "2000.00",
            minQty: 10,
            notes: "Harga grosir >= 10 Strip",
          },
          {
            unitCode: "key_box",
            channel: PriceChannel.OFFLINE,
            value: "22000.00",
            minQty: null,
            notes: "Harga per Box (isi 10 Strip)",
          },
        ],
        initialLot: {
          batchCode: "PCM-2611-001",
          expireDate: new Date("2028-11-28T00:00:00.000Z"),
          unitCost: "1000.0000",
          qtyInitial: "50.0000",
          suppliedAt: new Date("2026-11-28T00:00:00.000Z"),
        },
      },
      {
        sku: "OBT-AMX-500",
        barcode: "8991234560028",
        name: "Amoxicillin 500mg",
        productType: "Obat",
        manufacturer: "Kimia Farma",
        sediaan: "Kaplet 500mg",
        zatAktif: "Amoxicillin Trihydrate",
        drugClassification: DrugClassification.KERAS,
        isPrescriptionRequired: true,
        rackLocationId: rakObatKeras.id,
        taxId: taxPpn.id,
        categoryId: catAntibiotik.id,
        priceBuyRef: "4500.00",
        priceHet: "7500.00",
        stockMinimum: 5,
        stockMaximum: 50,
        packagingUnits: [
          {
            code: "key_strip",
            label: "Strip",
            isDefault: true,
            isBpomReportingUnit: true,
            dividend: "1.000000",
            divisor: "1.000000",
          },
          {
            code: "key_box",
            label: "Box",
            isDefault: false,
            isBpomReportingUnit: false,
            dividend: "10.000000",
            divisor: "1.000000",
          },
        ],
        priceTiers: [
          {
            unitCode: "key_strip",
            channel: PriceChannel.OFFLINE,
            value: "7500.00",
            minQty: null,
            notes: "Harga eceran dasar per Strip",
          },
          {
            unitCode: "key_box",
            channel: PriceChannel.OFFLINE,
            value: "70000.00",
            minQty: null,
            notes: "Harga per Box (isi 10 Strip)",
          },
        ],
        initialLot: {
          batchCode: "AMX-2611-001",
          expireDate: new Date("2028-06-30T00:00:00.000Z"),
          unitCost: "4500.0000",
          qtyInitial: "30.0000",
          suppliedAt: new Date("2026-11-28T00:00:00.000Z"),
        },
      },
    ];

    const seededProducts = [];
    for (const item of seedProducts) {
      seededProducts.push(
        await upsertProductWithInitialLot(tx, apotek.id, warehouse.id, item),
      );
    }

    const demoUsers: {
      email: string;
      fullName: string;
      role: ApotekRole;
      isPlatformAdmin: boolean;
    }[] = [
      {
        email: "admin@apotek.local",
        fullName: "Pemilik & Admin Platform",
        role: ApotekRole.OWNER,
        isPlatformAdmin: true,
      },
      {
        email: "apoteker@apotek.local",
        fullName: "Apoteker Penanggung Jawab",
        role: ApotekRole.APOTEKER,
        isPlatformAdmin: false,
      },
      {
        email: "kasir@apotek.local",
        fullName: "Staf Kasir Shift",
        role: ApotekRole.KASIR,
        isPlatformAdmin: false,
      },
    ];

    const defaultPasswordHash = hashPassword("Apotek123!");
    for (const u of demoUsers) {
      const user = await tx.user.upsert({
        where: { email: u.email },
        update: {
          fullName: u.fullName,
          isPlatformAdmin: u.isPlatformAdmin,
          isActive: true,
        },
        create: {
          email: u.email,
          fullName: u.fullName,
          passwordHash: defaultPasswordHash,
          isPlatformAdmin: u.isPlatformAdmin,
          isActive: true,
        },
      });
      await tx.apotekMembership.upsert({
        where: {
          userId_apotekId: { userId: user.id, apotekId: apotek.id },
        },
        update: {
          role: u.role,
          isActive: true,
        },
        create: {
          userId: user.id,
          apotekId: apotek.id,
          role: u.role,
          isActive: true,
        },
      });
    }

    return {
      apotekCode: apotek.code,
      warehouseName: warehouse.name,
      racks: [rakObatBebas.name, rakObatKeras.name],
      taxes: [taxPpn.label, taxNone.label],
      cashierSession: cashierSession.code,
      products: seededProducts.map((p) => `${p.name} (${p.sku})`),
      users: demoUsers.map((u) => `${u.email} (${u.role})`),
    };
  });

  console.log("Seed apotek berhasil:", JSON.stringify(result, null, 2));
}

main()
  .catch((error) => {
    console.error("Seed apotek gagal:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
