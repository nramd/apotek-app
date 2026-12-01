import "server-only";
import { ContactType, DrugClassification, PriceChannel, Prisma } from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import type { PageMeta } from "@/lib/api/response";
import { D, fromBaseQty, toDecString } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type { ProductListQuery } from "@/lib/validation/product";
import type {
  ProductDetail,
  ProductFormLookups,
  ProductListItem,
} from "@/server/products/dto";

async function findMatchingStockProductIds(
  apotekId: string,
  stockFilter: "low" | "empty",
): Promise<string[]> {
  if (stockFilter === "empty") {
    const rows = await prisma.$queryRaw<{ id: string }[]>`
      SELECT p."id"
      FROM "Product" p
      LEFT JOIN "StockLot" sl
        ON sl."productId" = p."id"
        AND sl."apotekId" = ${apotekId}
        AND sl."qtyRemaining" > 0
      WHERE p."apotekId" = ${apotekId}
        AND p."deletedAt" IS NULL
      GROUP BY p."id"
      HAVING COALESCE(SUM(sl."qtyRemaining"), 0) = 0
    `;
    return rows.map((r) => r.id);
  }

  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT p."id"
    FROM "Product" p
    LEFT JOIN "StockLot" sl
      ON sl."productId" = p."id"
      AND sl."apotekId" = ${apotekId}
      AND sl."qtyRemaining" > 0
    WHERE p."apotekId" = ${apotekId}
      AND p."deletedAt" IS NULL
    GROUP BY p."id", p."stockMinimum"
    HAVING COALESCE(SUM(sl."qtyRemaining"), 0) <= p."stockMinimum"
  `;
  return rows.map((r) => r.id);
}

export async function listProducts(
  ctx: ApotekContext,
  query: ProductListQuery,
): Promise<{ items: ProductListItem[]; meta: PageMeta }> {
  let stockIdFilter: string[] | undefined;
  if (query.stock !== "all") {
    stockIdFilter = await findMatchingStockProductIds(ctx.apotek.id, query.stock);
    if (stockIdFilter.length === 0) {
      return {
        items: [],
        meta: {
          page: query.page,
          pageSize: query.pageSize,
          total: 0,
          totalPages: 0,
        },
      };
    }
  }

  const where: Prisma.ProductWhereInput = {
    apotekId: ctx.apotek.id,
    deletedAt: null,
    ...(stockIdFilter ? { id: { in: stockIdFilter } } : {}),
    ...(query.classification
      ? { drugClassification: query.classification }
      : {}),
    ...(query.q
      ? {
          OR: [
            { name: { contains: query.q, mode: "insensitive" } },
            { zatAktif: { contains: query.q, mode: "insensitive" } },
            { sku: { contains: query.q, mode: "insensitive" } },
            { barcode: { equals: query.q } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.pageSize;

  const [total, products] = await prisma.$transaction([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy: { name: "asc" },
      skip,
      take: query.pageSize,
      include: {
        rackLocation: { select: { name: true } },
        packagingUnits: {
          orderBy: [{ isDefault: "desc" }, { label: "asc" }],
        },
        priceSellTiers: {
          where: {
            channel: PriceChannel.OFFLINE,
            minQty: null,
          },
        },
      },
    }),
  ]);

  const productIds = products.map((p) => p.id);
  const stockAggs =
    productIds.length > 0
      ? await prisma.stockLot.groupBy({
          by: ["productId"],
          where: {
            apotekId: ctx.apotek.id,
            productId: { in: productIds },
            qtyRemaining: { gt: 0 },
          },
          _sum: { qtyRemaining: true },
          _min: { expireDate: true },
        })
      : [];

  const stockByProductId = new Map(stockAggs.map((s) => [s.productId, s]));

  const items: ProductListItem[] = products.map((product) => {
    const stockAgg = stockByProductId.get(product.id);
    const stockSum = stockAgg?._sum.qtyRemaining ?? D(0);
    const defaultUnit =
      product.packagingUnits.find((u) => u.isDefault) ?? product.packagingUnits[0];

    // Pilih satuan kemasan terbesar (rasio > 1) untuk tampilan ringkas di tabel
    let largestUnit = null as (typeof product.packagingUnits)[number] | null;
    let largestRatio = D(1);
    for (const unit of product.packagingUnits) {
      const ratio = D(unit.dividend).div(D(unit.divisor));
      if (ratio.gt(largestRatio)) {
        largestRatio = ratio;
        largestUnit = unit;
      }
    }

    const baseTier = product.priceSellTiers.find(
      (t) =>
        t.packagingUnitId === defaultUnit?.id &&
        (t.membershipCode === null || t.membershipCode === ""),
    );

    return {
      id: product.id,
      name: product.name,
      zatAktif: product.zatAktif,
      sku: product.sku,
      barcode: product.barcode,
      drugClassification: product.drugClassification,
      isPrescriptionRequired: product.isPrescriptionRequired,
      rackLocationName: product.rackLocation?.name ?? null,
      stockTotalBase: stockSum.toFixed(4),
      defaultUnitLabel: defaultUnit?.label ?? "Unit",
      largestUnitLabel: largestUnit?.label ?? null,
      largestUnitQty: largestUnit
        ? fromBaseQty(stockSum, largestUnit).toFixed(2)
        : null,
      nearestExpireDate: stockAgg?._min.expireDate
        ? stockAgg._min.expireDate.toISOString().slice(0, 10)
        : null,
      baseSellPrice: baseTier ? baseTier.value.toFixed(2) : null,
      stockMinimum: product.stockMinimum,
      allowedToSell: product.allowedToSell,
    };
  });

  return {
    items,
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function getProductDetail(
  ctx: ApotekContext,
  id: string,
): Promise<ProductDetail> {
  const product = await prisma.product.findFirst({
    where: {
      id,
      apotekId: ctx.apotek.id,
      deletedAt: null,
    },
    include: {
      categories: { select: { categoryId: true } },
      packagingUnits: {
        orderBy: [{ isDefault: "desc" }, { label: "asc" }],
        include: {
          _count: {
            select: {
              saleItems: true,
              purchaseItems: true,
              purchaseBaseItems: true,
              concoctionIngredients: true,
              prescriptionFileItems: true,
              prescriptionItems: true,
              concoctionComponents: true,
            },
          },
        },
      },
      priceSellTiers: {
        orderBy: [{ channel: "asc" }, { minQty: "asc" }],
        include: {
          packagingUnit: { select: { code: true, label: true } },
        },
      },
      stockLots: {
        where: { qtyRemaining: { gt: 0 } },
        orderBy: [{ expireDate: "asc" }, { suppliedAt: "asc" }],
        include: {
          warehouse: { select: { name: true } },
        },
      },
      _count: {
        select: { stockLots: true },
      },
    },
  });

  if (!product) {
    throw new AppError(404, "PRODUCT_NOT_FOUND", "Produk tidak ditemukan.");
  }

  const hasStockLots = product._count.stockLots > 0;

  return {
    id: product.id,
    name: product.name,
    productType: product.productType,
    sku: product.sku,
    barcode: product.barcode,
    nie: product.nie,
    manufacturer: product.manufacturer,
    sediaan: product.sediaan,
    zatAktif: product.zatAktif,
    drugClassification: product.drugClassification,
    isPrescriptionRequired: product.isPrescriptionRequired,
    indication: product.indication,
    notes: product.notes,
    rackLocationId: product.rackLocationId,
    taxId: product.taxId,
    categoryIds: product.categories.map((c) => c.categoryId),
    priceBuyRef: product.priceBuyRef.toFixed(2),
    priceHet: product.priceHet.toFixed(2),
    priceSellType: product.priceSellType,
    salesCommissionType: product.salesCommissionType,
    salesCommissionValue: product.salesCommissionValue.toFixed(2),
    stockMinimum: product.stockMinimum,
    stockMaximum: product.stockMaximum,
    targetRestockPeriod: product.targetRestockPeriod,
    allowedToSell: product.allowedToSell,
    displayInCatalog: product.displayInCatalog,
    hasStockLots,
    units: product.packagingUnits.map((unit) => {
      const refCount =
        unit._count.saleItems +
        unit._count.purchaseItems +
        unit._count.purchaseBaseItems +
        unit._count.concoctionIngredients +
        unit._count.prescriptionFileItems +
        unit._count.prescriptionItems +
        unit._count.concoctionComponents;

      return {
        id: unit.id,
        code: unit.code,
        label: unit.label,
        isDefault: unit.isDefault,
        isBpomReportingUnit: unit.isBpomReportingUnit,
        dividend: toDecString(unit.dividend, 6) ?? "1.000000",
        divisor: toDecString(unit.divisor, 6) ?? "1.000000",
        locked: refCount > 0 || (unit.isDefault && hasStockLots),
      };
    }),
    priceSellTiers: product.priceSellTiers.map((tier) => ({
      id: tier.id,
      packagingUnitId: tier.packagingUnitId,
      unitCode: tier.packagingUnit?.code ?? "",
      unitLabel: tier.packagingUnit?.label ?? "-",
      channel: tier.channel,
      value: tier.value.toFixed(2),
      minQty: tier.minQty,
      membershipCode: tier.membershipCode,
      notes: tier.notes,
    })),
    stockLots: product.stockLots.map((lot) => ({
      id: lot.id,
      batchCode: lot.batchCode,
      expireDate: lot.expireDate.toISOString().slice(0, 10),
      unitCost: lot.unitCost.toFixed(4),
      qtyInitial: lot.qtyInitial.toFixed(4),
      qtyRemaining: lot.qtyRemaining.toFixed(4),
      suppliedAt: lot.suppliedAt.toISOString().slice(0, 10),
      warehouseName: lot.warehouse.name,
    })),
  };
}

export async function getProductFormLookups(
  ctx: ApotekContext,
): Promise<ProductFormLookups> {
  const [racks, taxes, categories, unitCatalogs] = await Promise.all([
    prisma.rackLocation.findMany({
      where: {
        warehouse: {
          apotekId: ctx.apotek.id,
          isActive: true,
        },
      },
      orderBy: [{ warehouse: { name: "asc" } }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        warehouse: { select: { name: true } },
      },
    }),
    prisma.tax.findMany({
      where: {
        apotekId: ctx.apotek.id,
        isActive: true,
        deletedAt: null,
      },
      orderBy: { percentage: "desc" },
      select: {
        id: true,
        code: true,
        label: true,
        percentage: true,
      },
    }),
    prisma.category.findMany({
      where: { apotekId: ctx.apotek.id },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.unitCatalog.findMany({
      where: { apotekId: ctx.apotek.id, isActive: true },
      orderBy: { label: "asc" },
      select: { id: true, code: true, label: true },
    }),
  ]);

  return {
    racks: racks.map((r) => ({
      id: r.id,
      name: r.name,
      warehouseName: r.warehouse.name,
    })),
    taxes: taxes.map((t) => ({
      id: t.id,
      code: t.code,
      label: t.label,
      percentage: t.percentage.toFixed(2),
    })),
    categories,
    unitCatalogs,
  };
}

export async function getDashboardSummary(ctx: ApotekContext) {
  const now = new Date();
  const in90Days = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);

  const todayWib = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(now);
  const startTodayWib = new Date(`${todayWib}T00:00:00.000+07:00`);
  const start7DaysAgoWib = new Date(
    startTodayWib.getTime() - 6 * 24 * 60 * 60 * 1000,
  );

  const [
    activeProducts,
    lowStockIds,
    expiringLots,
    activeContacts,
    contactGroups,
    productClassGroups,
    openPrescriptionsCount,
    recentSales,
  ] = await Promise.all([
    prisma.product.count({
      where: { apotekId: ctx.apotek.id, deletedAt: null },
    }),
    findMatchingStockProductIds(ctx.apotek.id, "low"),
    prisma.stockLot.count({
      where: {
        apotekId: ctx.apotek.id,
        qtyRemaining: { gt: 0 },
        expireDate: { lte: in90Days },
      },
    }),
    prisma.contact.count({
      where: { apotekId: ctx.apotek.id, deletedAt: null },
    }),
    prisma.contact.groupBy({
      by: ["contactType"],
      where: { apotekId: ctx.apotek.id, deletedAt: null },
      _count: { _all: true },
    }),
    prisma.product.groupBy({
      by: ["drugClassification"],
      where: { apotekId: ctx.apotek.id, deletedAt: null },
      _count: { _all: true },
    }),
    prisma.prescription.count({
      where: { apotekId: ctx.apotek.id, handlingStatus: "OPEN" },
    }),
    prisma.saleInvoice.findMany({
      where: {
        apotekId: ctx.apotek.id,
        isVoided: false,
        userCreatedAt: { gte: start7DaysAgoWib },
      },
      select: {
        userCreatedAt: true,
        grandTotal: true,
      },
    }),
  ]);

  const contactByType: Record<ContactType, number> = {
    SUPPLIER: 0,
    CUSTOMER: 0,
    PHYSICIAN: 0,
  };
  for (const g of contactGroups) {
    contactByType[g.contactType] = g._count._all;
  }

  const dayFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  });
  const shortDayFmt = new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    timeZone: "Asia/Jakarta",
  });

  const dailyMap = new Map<string, { count: number; revenue: ReturnType<typeof D> }>();
  const salesLast7Days: {
    date: string;
    dayLabel: string;
    count: number;
    revenue: string;
  }[] = [];

  for (let i = 6; i >= 0; i--) {
    const d = new Date(startTodayWib.getTime() - i * 24 * 60 * 60 * 1000);
    const key = dayFmt.format(d);
    const entry = { count: 0, revenue: D(0) };
    dailyMap.set(key, entry);
    salesLast7Days.push({
      date: key,
      dayLabel: shortDayFmt.format(d),
      count: 0,
      revenue: "0.00",
    });
  }

  let todaySalesCount = 0;
  let todayRevenue = D(0);

  for (const s of recentSales) {
    const key = dayFmt.format(s.userCreatedAt);
    const rev = D(s.grandTotal);
    const bucket = dailyMap.get(key);
    if (bucket) {
      bucket.count += 1;
      bucket.revenue = bucket.revenue.add(rev);
    }
    if (key === todayWib) {
      todaySalesCount += 1;
      todayRevenue = todayRevenue.add(rev);
    }
  }

  for (const row of salesLast7Days) {
    const bucket = dailyMap.get(row.date);
    if (bucket) {
      row.count = bucket.count;
      row.revenue = bucket.revenue.toFixed(2);
    }
  }

  const classLabels: Record<DrugClassification, string> = {
    BIASA: "Obat Bebas",
    BEBAS_TERBATAS: "Bebas Terbatas",
    KERAS: "Obat Keras",
    PSIKOTROPIKA: "Psikotropika",
    NARKOTIKA: "Narkotika",
    ALKES: "Alkes",
    LAINNYA: "Lainnya",
  };

  const productClassBreakdown = productClassGroups
    .map((g) => ({
      classification: g.drugClassification,
      label: classLabels[g.drugClassification],
      count: g._count._all,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    activeProducts,
    lowStockCount: lowStockIds.length,
    expiringLotsCount: expiringLots,
    activeContacts,
    supplierCount: contactByType.SUPPLIER,
    customerCount: contactByType.CUSTOMER,
    physicianCount: contactByType.PHYSICIAN,
    openPrescriptionsCount,
    todaySalesCount,
    todayRevenue: todayRevenue.toFixed(2),
    salesLast7Days,
    productClassBreakdown,
  };
}
