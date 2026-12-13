import {
  DrugClassification,
  PriceChannel,
  PriceSellType,
  SalesCommissionType,
} from "@prisma/client";
import { z } from "zod";
import { D, pricePerBaseUnit } from "@/lib/decimal";
import {
  zMoney,
  zOptionalText,
  zPagination,
  zRatio,
} from "@/lib/validation/common";

export const DRUG_CLASSIFICATIONS_REQUIRING_RX = new Set<DrugClassification>([
  DrugClassification.KERAS,
  DrugClassification.PSIKOTROPIKA,
  DrugClassification.NARKOTIKA,
]);

export const DRUG_CLASSIFICATIONS_STRICT_HET = new Set<DrugClassification>([
  DrugClassification.BIASA,
  DrugClassification.BEBAS_TERBATAS,
  DrugClassification.KERAS,
  DrugClassification.PSIKOTROPIKA,
  DrugClassification.NARKOTIKA,
]);

export const packagingUnitInput = z.object({
  id: z.string().cuid().optional(),
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^key_[a-z0-9_]{1,40}$/, "Kode satuan harus berformat key_nama (huruf kecil/angka/_)"),
  label: z.string().trim().min(1, "Nama satuan wajib diisi").max(30),
  isDefault: z.boolean(),
  isBpomReportingUnit: z.boolean().default(false),
  dividend: zRatio,
  divisor: zRatio,
});

export const priceSellTierInput = z.object({
  id: z.string().cuid().optional(),
  unitCode: z.string().trim().min(1, "Satuan wajib dipilih"),
  channel: z.enum(PriceChannel),
  value: zMoney,
  minQty: z.number().int().min(1, "Minimal qty minimal 1").nullable(),
  membershipCode: zOptionalText(30),
  notes: zOptionalText(120),
});

const productRawSchema = z.object({
  name: z.string().trim().min(2, "Nama produk minimal 2 karakter").max(150),
  productType: z.string().trim().min(1).max(30).default("Obat"),
  sku: zOptionalText(40),
  barcode: zOptionalText(40),
  nie: zOptionalText(40),
  manufacturer: zOptionalText(100),
  sediaan: zOptionalText(60),
  zatAktif: zOptionalText(150),
  drugClassification: z.enum(DrugClassification),
  isPrescriptionRequired: z.boolean(),
  indication: zOptionalText(500),
  notes: zOptionalText(500),
  rackLocationId: z.string().cuid().nullable(),
  taxId: z.string().cuid().nullable(),
  categoryIds: z.array(z.string().cuid()).max(10).default([]),
  priceBuyRef: zMoney.default("0"),
  priceHet: zMoney.default("0"),
  priceSellType: z.enum(PriceSellType).default("AUTOMATIC"),
  salesCommissionType: z.enum(SalesCommissionType).default("NONE"),
  salesCommissionValue: zMoney.default("0"),
  stockMinimum: z.number().int().min(0).max(1_000_000),
  stockMaximum: z.number().int().min(0).max(1_000_000),
  targetRestockPeriod: z.number().int().min(1).max(365).default(7),
  allowedToSell: z.boolean().default(true),
  displayInCatalog: z.boolean().default(false),
  packagingUnits: z.array(packagingUnitInput).min(1, "Minimal 1 satuan harus diisi").max(10),
  priceSellTiers: z.array(priceSellTierInput).min(1, "Minimal 1 harga jual harus diisi").max(30),
  ignoreBarcodeDuplicatedWarning: z.boolean().default(false),
});

export const productInput = productRawSchema
  .superRefine((data, ctx) => {
    // P1: Tepat satu satuan dasar (isDefault = true) dan rasio 1/1
    const defaultUnits = data.packagingUnits.filter((u) => u.isDefault);
    if (defaultUnits.length !== 1) {
      ctx.addIssue({
        code: "custom",
        path: ["packagingUnits"],
        message: "Harus terdapat tepat satu satuan dasar (default)",
      });
    } else {
      const defIndex = data.packagingUnits.findIndex((u) => u.isDefault);
      const defUnit = defaultUnits[0];
      if (!D(defUnit.dividend).eq(D(defUnit.divisor))) {
        ctx.addIssue({
          code: "custom",
          path: ["packagingUnits", defIndex, "dividend"],
          message: "Rasio satuan dasar harus 1 : 1 (dividend sama dengan divisor)",
        });
      }
    }

    // P2: Kode dan label satuan unik di dalam produk
    const seenCodes = new Set<string>();
    const seenLabels = new Set<string>();
    data.packagingUnits.forEach((unit, idx) => {
      const normCode = unit.code.toLowerCase();
      if (seenCodes.has(normCode)) {
        ctx.addIssue({
          code: "custom",
          path: ["packagingUnits", idx, "code"],
          message: `Kode satuan "${unit.code}" duplikat`,
        });
      }
      seenCodes.add(normCode);

      const normLabel = unit.label.trim().toLowerCase();
      if (seenLabels.has(normLabel)) {
        ctx.addIssue({
          code: "custom",
          path: ["packagingUnits", idx, "label"],
          message: `Label satuan "${unit.label}" duplikat`,
        });
      }
      seenLabels.add(normLabel);
    });

    // P3: Maksimal satu satuan pelaporan BPOM
    const bpomIndices = data.packagingUnits
      .map((u, idx) => (u.isBpomReportingUnit ? idx : -1))
      .filter((idx) => idx >= 0);
    if (bpomIndices.length > 1) {
      ctx.addIssue({
        code: "custom",
        path: ["packagingUnits", bpomIndices[1], "isBpomReportingUnit"],
        message: "Maksimal satu satuan yang ditandai untuk pelaporan BPOM",
      });
    }

    const unitByCode = new Map(
      data.packagingUnits.map((u) => [u.code.toLowerCase(), u]),
    );
    const defaultUnitCode = defaultUnits[0]?.code.toLowerCase();

    // P4, P5, P6: Validasi referensi unit, tier dasar wajib, & keunikan kombinasi tier
    const seenTierKeys = new Set<string>();
    let hasDefaultBaseTier = false;
    const basePricesByGroup = new Map<string, ReturnType<typeof D>>();

    data.priceSellTiers.forEach((tier, idx) => {
      const normUnitCode = tier.unitCode.toLowerCase();
      const matchedUnit = unitByCode.get(normUnitCode);
      if (!matchedUnit) {
        ctx.addIssue({
          code: "custom",
          path: ["priceSellTiers", idx, "unitCode"],
          message: "Satuan harga tidak ditemukan pada daftar satuan produk",
        });
        return;
      }

      const normMember = (tier.membershipCode ?? "").trim().toUpperCase();
      const tierKey = `${normUnitCode}|${tier.channel}|${tier.minQty ?? "BASE"}|${normMember}`;
      if (seenTierKeys.has(tierKey)) {
        ctx.addIssue({
          code: "custom",
          path: ["priceSellTiers", idx, "value"],
          message: "Kombinasi satuan, kanal, min qty, dan member duplikat",
        });
      }
      seenTierKeys.add(tierKey);

      if (
        tier.channel === PriceChannel.OFFLINE &&
        tier.minQty === null &&
        normMember === "" &&
        normUnitCode === defaultUnitCode
      ) {
        hasDefaultBaseTier = true;
      }

      if (tier.minQty === null) {
        const groupKey = `${tier.channel}|${normMember}`;
        if (normUnitCode === defaultUnitCode || !basePricesByGroup.has(groupKey)) {
          basePricesByGroup.set(groupKey, pricePerBaseUnit(tier.value, matchedUnit));
        }
      }
    });

    if (!hasDefaultBaseTier) {
      ctx.addIssue({
        code: "custom",
        path: ["priceSellTiers"],
        message:
          "Wajib terdapat harga dasar OFFLINE (minQty kosong, umum) pada satuan dasar produk",
      });
    }

    // P7 & P8: Validasi harga grosir <= harga dasar & HET untuk golongan obat
    const het = D(data.priceHet);
    const strictHet = DRUG_CLASSIFICATIONS_STRICT_HET.has(data.drugClassification);
    const fallbackBase = basePricesByGroup.get(`${PriceChannel.OFFLINE}|`);

    data.priceSellTiers.forEach((tier, idx) => {
      const matchedUnit = unitByCode.get(tier.unitCode.toLowerCase());
      if (!matchedUnit) return;

      const perBase = pricePerBaseUnit(tier.value, matchedUnit);

      if (tier.minQty !== null) {
        const normMember = (tier.membershipCode ?? "").trim().toUpperCase();
        const refBase =
          basePricesByGroup.get(`${tier.channel}|${normMember}`) ?? fallbackBase;
        if (refBase && perBase.gt(refBase)) {
          ctx.addIssue({
            code: "custom",
            path: ["priceSellTiers", idx, "value"],
            message:
              "Harga grosir per satuan dasar tidak boleh lebih tinggi dari harga dasar",
          });
        }
      }

      if (strictHet && het.gt(0) && perBase.gt(het)) {
        ctx.addIssue({
          code: "custom",
          path: ["priceSellTiers", idx, "value"],
          message: `Harga per satuan dasar melebihi HET (${het.toFixed(2)}) untuk golongan obat`,
        });
      }
    });

    // P9: Batas stok maksimum
    if (data.stockMaximum !== 0 && data.stockMaximum < data.stockMinimum) {
      ctx.addIssue({
        code: "custom",
        path: ["stockMaximum"],
        message: "Stok maksimum harus 0 atau >= stok minimum",
      });
    }
  })
  .transform((data) => {
    const hasExplicitBpom = data.packagingUnits.some((u) => u.isBpomReportingUnit);
    return {
      ...data,
      packagingUnits: hasExplicitBpom
        ? data.packagingUnits
        : data.packagingUnits.map((u) => ({
            ...u,
            isBpomReportingUnit: u.isDefault,
          })),
      // P10: Obat keras / psikotropika / narkotika wajib resep dokter
      isPrescriptionRequired: DRUG_CLASSIFICATIONS_REQUIRING_RX.has(
        data.drugClassification,
      )
        ? true
        : data.isPrescriptionRequired,
    };
  });

export const productListQuery = zPagination.extend({
  q: z.string().trim().max(100).optional(),
  classification: z.enum(DrugClassification).optional(),
  stock: z.enum(["all", "low", "empty"]).default("all"),
});

export type ProductFormValues = z.input<typeof productRawSchema>;
export type ProductInput = z.output<typeof productInput>;
export type ProductListQuery = z.output<typeof productListQuery>;
