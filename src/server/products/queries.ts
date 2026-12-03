import "server-only";
import {
  ContactType,
  DrugClassification,
  PriceChannel,
  Prisma,
  PurchaseOrderStatus,
} from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import type { PageMeta } from "@/lib/api/response";
import { D, fromBaseQty, roundMoney, roundQty, toDecString } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type { ProductListQuery } from "@/lib/validation/product";
import type {
  ProductDetail,
  ProductFormLookups,
  ProductListItem,
  ProductStockCardDrawerDto,
  ProductStockCardRange,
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
  const activeLots =
    productIds.length > 0
      ? await prisma.stockLot.findMany({
          where: {
            apotekId: ctx.apotek.id,
            productId: { in: productIds },
            qtyRemaining: { gt: 0 },
          },
          orderBy: [{ expireDate: "asc" }, { suppliedAt: "asc" }],
          select: {
            productId: true,
            batchCode: true,
            expireDate: true,
            qtyRemaining: true,
            unitCost: true,
          },
        })
      : [];

  const lotMetaByProductId = new Map<
    string,
    {
      stockSum: ReturnType<typeof D>;
      batchCount: number;
      nearestExpireDate: string | null;
      nearestBatchCode: string | null;
      latestUnitCost: string | null;
    }
  >();

  for (const lot of activeLots) {
    const existing = lotMetaByProductId.get(lot.productId);
    const qty = D(lot.qtyRemaining);
    const edStr = lot.expireDate.toISOString().slice(0, 10);
    if (!existing) {
      lotMetaByProductId.set(lot.productId, {
        stockSum: qty,
        batchCount: 1,
        nearestExpireDate: edStr,
        nearestBatchCode: lot.batchCode,
        latestUnitCost: roundMoney(D(lot.unitCost)).toFixed(2),
      });
    } else {
      existing.stockSum = existing.stockSum.add(qty);
      existing.batchCount += 1;
    }
  }

  const items: ProductListItem[] = products.map((product) => {
    const lotMeta = lotMetaByProductId.get(product.id);
    const stockSum = lotMeta?.stockSum ?? D(0);
    const defaultUnit =
      product.packagingUnits.find((u) => u.isDefault) ?? product.packagingUnits[0];

    // Pilih satuan kemasan terbesar (rasio > 1) untuk tampilan ringkas di tabel
    let largestUnit = null as (typeof product.packagingUnits)[number] | null;
    let largestRatio = D(1);
    const unitWithRatios = product.packagingUnits.map((unit) => {
      const ratio = D(unit.dividend).div(D(unit.divisor));
      if (ratio.gt(largestRatio)) {
        largestRatio = ratio;
        largestUnit = unit;
      }
      const tier = product.priceSellTiers.find(
        (t) =>
          t.packagingUnitId === unit.id &&
          (t.membershipCode === null || t.membershipCode === ""),
      );
      const ratioFormatted = ratio.toDecimalPlaces(2).toString();
      return {
        unit,
        ratio,
        sellPrice: tier ? tier.value.toFixed(2) : null,
        ratioLabel: unit.isDefault
          ? "Dasar"
          : `1 ${unit.label} = ${ratioFormatted} ${defaultUnit?.label ?? "Unit"}`,
      };
    });

    const baseTier = product.priceSellTiers.find(
      (t) =>
        t.packagingUnitId === defaultUnit?.id &&
        (t.membershipCode === null || t.membershipCode === ""),
    );
    const largestTier = largestUnit
      ? product.priceSellTiers.find(
          (t) =>
            t.packagingUnitId === largestUnit?.id &&
            (t.membershipCode === null || t.membershipCode === ""),
        )
      : null;

    const unitStocks = unitWithRatios
      .sort((a, b) => {
        if (a.unit.isDefault !== b.unit.isDefault) return a.unit.isDefault ? -1 : 1;
        return a.ratio.cmp(b.ratio);
      })
      .slice(0, 3)
      .map((entry) => ({
        label: entry.unit.label,
        qty: fromBaseQty(stockSum, entry.unit).toFixed(2),
        ratioLabel: entry.ratioLabel,
        sellPrice: entry.sellPrice,
        isDefault: entry.unit.isDefault,
      }));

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
      nearestExpireDate: lotMeta?.nearestExpireDate ?? null,
      nearestBatchCode: lotMeta?.nearestBatchCode ?? null,
      activeBatchCount: lotMeta?.batchCount ?? 0,
      priceBuyRef: product.priceBuyRef.toFixed(2),
      latestUnitCost: lotMeta?.latestUnitCost ?? null,
      baseSellPrice: baseTier ? baseTier.value.toFixed(2) : null,
      largestSellPrice: largestTier ? largestTier.value.toFixed(2) : null,
      unitStocks,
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
  const monthStartWib = new Date(`${todayWib.slice(0, 7)}-01T00:00:00.000+07:00`);
  const start7DaysAgoWib = new Date(
    startTodayWib.getTime() - 6 * 24 * 60 * 60 * 1000,
  );
  const salesSince =
    monthStartWib.getTime() < start7DaysAgoWib.getTime()
      ? monthStartWib
      : start7DaysAgoWib;

  const [
    activeProducts,
    lowStockIds,
    activeLots,
    activeContacts,
    contactGroups,
    productClassGroups,
    openPrescriptionsCount,
    openPoCount,
    salesRows,
  ] = await Promise.all([
    prisma.product.count({
      where: { apotekId: ctx.apotek.id, deletedAt: null },
    }),
    findMatchingStockProductIds(ctx.apotek.id, "low"),
    prisma.stockLot.findMany({
      where: {
        apotekId: ctx.apotek.id,
        qtyRemaining: { gt: 0 },
      },
      orderBy: [{ expireDate: "asc" }, { suppliedAt: "asc" }],
      select: {
        id: true,
        productId: true,
        batchCode: true,
        expireDate: true,
        qtyRemaining: true,
        unitCost: true,
        warehouse: { select: { name: true } },
        product: {
          select: {
            name: true,
            sku: true,
            packagingUnits: {
              where: { isDefault: true },
              select: { label: true },
            },
          },
        },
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
    prisma.purchaseOrder.count({
      where: {
        apotekId: ctx.apotek.id,
        status: {
          in: [PurchaseOrderStatus.SENT, PurchaseOrderStatus.PARTIAL_RECEIVED],
        },
      },
    }),
    prisma.saleInvoice.findMany({
      where: {
        apotekId: ctx.apotek.id,
        isVoided: false,
        userCreatedAt: { gte: salesSince },
      },
      select: {
        userCreatedAt: true,
        grandTotal: true,
        items: { select: { cogsTotal: true } },
      },
    }),
  ]);

  const lowStockProductsRaw =
    lowStockIds.length > 0
      ? await prisma.product.findMany({
          where: {
            apotekId: ctx.apotek.id,
            id: { in: lowStockIds },
            deletedAt: null,
          },
          select: {
            id: true,
            name: true,
            sku: true,
            drugClassification: true,
            stockMinimum: true,
            packagingUnits: {
              where: { isDefault: true },
              select: { label: true },
            },
          },
        })
      : [];

  let totalStockAssetValue = D(0);
  let expiringLotsCount = 0;
  let expiring90DaysValue = D(0);
  const stockSumByProductId = new Map<string, ReturnType<typeof D>>();
  const expiringBatchItems: {
    id: string;
    productId: string;
    productName: string;
    sku: string | null;
    batchCode: string;
    warehouseName: string;
    expireDate: string;
    daysLeft: number;
    qtyRemaining: string;
    unitLabel: string;
    stockValue: string;
  }[] = [];

  for (const lot of activeLots) {
    const qty = D(lot.qtyRemaining);
    const val = roundMoney(qty.mul(D(lot.unitCost)));
    totalStockAssetValue = roundMoney(totalStockAssetValue.add(val));
    stockSumByProductId.set(
      lot.productId,
      roundQty((stockSumByProductId.get(lot.productId) ?? D(0)).add(qty)),
    );

    if (lot.expireDate <= in90Days) {
      expiringLotsCount += 1;
      expiring90DaysValue = roundMoney(expiring90DaysValue.add(val));
      if (expiringBatchItems.length < 6) {
        const daysLeft = Math.ceil(
          (lot.expireDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
        );
        expiringBatchItems.push({
          id: lot.id,
          productId: lot.productId,
          productName: lot.product.name,
          sku: lot.product.sku,
          batchCode: lot.batchCode,
          warehouseName: lot.warehouse.name,
          expireDate: lot.expireDate.toISOString().slice(0, 10),
          daysLeft,
          qtyRemaining: qty.toFixed(2),
          unitLabel: lot.product.packagingUnits[0]?.label ?? "Unit",
          stockValue: val.toFixed(2),
        });
      }
    }
  }

  const criticalDefectaItems = lowStockProductsRaw
    .map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      drugClassification: p.drugClassification,
      stockTotalBase: (stockSumByProductId.get(p.id) ?? D(0)).toFixed(2),
      stockMinimum: p.stockMinimum,
      unitLabel: p.packagingUnits[0]?.label ?? "Unit",
    }))
    .sort((a, b) => {
      const cmp = D(a.stockTotalBase).cmp(D(b.stockTotalBase));
      return cmp !== 0 ? cmp : a.name.localeCompare(b.name);
    })
    .slice(0, 6);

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
  let todayCogs = D(0);
  let monthSalesCount = 0;
  let monthRevenue = D(0);
  let monthCogs = D(0);

  for (const s of salesRows) {
    const key = dayFmt.format(s.userCreatedAt);
    const rev = D(s.grandTotal);
    const cogs = s.items.reduce((acc, it) => acc.add(D(it.cogsTotal)), D(0));

    if (s.userCreatedAt >= start7DaysAgoWib) {
      const bucket = dailyMap.get(key);
      if (bucket) {
        bucket.count += 1;
        bucket.revenue = bucket.revenue.add(rev);
      }
    }
    if (s.userCreatedAt >= monthStartWib) {
      monthSalesCount += 1;
      monthRevenue = roundMoney(monthRevenue.add(rev));
      monthCogs = roundMoney(monthCogs.add(cogs));
    }
    if (key === todayWib) {
      todaySalesCount += 1;
      todayRevenue = roundMoney(todayRevenue.add(rev));
      todayCogs = roundMoney(todayCogs.add(cogs));
    }
  }

  for (const row of salesLast7Days) {
    const bucket = dailyMap.get(row.date);
    if (bucket) {
      row.count = bucket.count;
      row.revenue = bucket.revenue.toFixed(2);
    }
  }

  const todayGrossProfit = roundMoney(todayRevenue.sub(todayCogs));
  const todayMarginPercent = todayRevenue.gt(0)
    ? todayGrossProfit.div(todayRevenue).mul(100).toFixed(1)
    : "0.0";
  const monthGrossProfit = roundMoney(monthRevenue.sub(monthCogs));
  const monthMarginPercent = monthRevenue.gt(0)
    ? monthGrossProfit.div(monthRevenue).mul(100).toFixed(1)
    : "0.0";
  const monthAvgOrderValue =
    monthSalesCount > 0
      ? roundMoney(monthRevenue.div(monthSalesCount))
      : D(0);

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
    expiringLotsCount,
    activeBatchCount: activeLots.length,
    totalStockAssetValue: totalStockAssetValue.toFixed(2),
    expiring90DaysValue: expiring90DaysValue.toFixed(2),
    activeContacts,
    supplierCount: contactByType.SUPPLIER,
    customerCount: contactByType.CUSTOMER,
    physicianCount: contactByType.PHYSICIAN,
    openPrescriptionsCount,
    openPoCount,
    todaySalesCount,
    todayRevenue: todayRevenue.toFixed(2),
    todayGrossProfit: todayGrossProfit.toFixed(2),
    todayMarginPercent,
    monthSalesCount,
    monthRevenue: monthRevenue.toFixed(2),
    monthCogs: monthCogs.toFixed(2),
    monthGrossProfit: monthGrossProfit.toFixed(2),
    monthMarginPercent,
    monthAvgOrderValue: monthAvgOrderValue.toFixed(2),
    salesLast7Days,
    productClassBreakdown,
    criticalDefectaItems,
    expiringBatchItems,
  };
}

export async function getProductStockCardDrawerData(
  ctx: ApotekContext,
  productId: string,
  params?: {
    range?: ProductStockCardRange;
    warehouseId?: string | null;
  },
): Promise<ProductStockCardDrawerDto> {
  const range: ProductStockCardRange =
    params?.range === "30d" || params?.range === "all" ? params.range : "90d";
  const warehouseFilter = params?.warehouseId?.trim() || null;

  const product = await prisma.product.findFirst({
    where: {
      id: productId,
      apotekId: ctx.apotek.id,
      deletedAt: null,
    },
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
  });

  if (!product) {
    throw new AppError(404, "PRODUCT_NOT_FOUND", "Produk tidak ditemukan.");
  }

  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const daysBack = range === "30d" ? 30 : range === "90d" ? 90 : 3650;
  const startDate = new Date(`${todayStr}T00:00:00.000+07:00`);
  if (range !== "all") {
    startDate.setUTCDate(startDate.getUTCDate() - daysBack);
  } else {
    startDate.setUTCFullYear(2000, 0, 1);
  }
  const fromStr =
    range === "all" ? "2000-01-01" : startDate.toISOString().slice(0, 10);
  const endDate = new Date(`${todayStr}T23:59:59.999+07:00`);

  const [warehouses, lots, mutations] = await Promise.all([
    prisma.warehouse.findMany({
      where: { apotekId: ctx.apotek.id, isActive: true },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
    prisma.stockLot.findMany({
      where: {
        apotekId: ctx.apotek.id,
        productId: product.id,
        qtyRemaining: { gt: 0 },
        ...(warehouseFilter ? { warehouseId: warehouseFilter } : {}),
      },
      orderBy: [{ expireDate: "asc" }, { suppliedAt: "asc" }],
      include: {
        warehouse: { select: { name: true } },
      },
    }),
    prisma.stockMutation.findMany({
      where: {
        apotekId: ctx.apotek.id,
        productId: product.id,
        ...(warehouseFilter ? { warehouseId: warehouseFilter } : {}),
        ...(range === "all" ? {} : { createdAt: { gte: startDate, lte: endDate } }),
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      include: {
        warehouse: { select: { name: true } },
        stockLot: { select: { batchCode: true, expireDate: true } },
        saleInvoice: { select: { sysInvoiceCode: true } },
        purchaseInvoice: { select: { invoiceCode: true } },
        prescription: { select: { prescriptionCode: true } },
        purchaseReturn: { select: { code: true } },
        saleReturn: { select: { code: true } },
      },
    }),
  ]);

  let currentStockQty = D(0);
  let totalStockValue = D(0);
  const fefoLots = lots.map((lot, idx) => {
    const qtyRem = D(lot.qtyRemaining);
    const val = roundMoney(qtyRem.mul(D(lot.unitCost)));
    currentStockQty = roundQty(currentStockQty.add(qtyRem));
    totalStockValue = roundMoney(totalStockValue.add(val));
    return {
      id: lot.id,
      fefoRank: idx + 1,
      batchCode: lot.batchCode,
      warehouseId: lot.warehouseId,
      warehouseName: lot.warehouse.name,
      expireDate: lot.expireDate.toISOString().slice(0, 10),
      suppliedAt: lot.suppliedAt.toISOString().slice(0, 10),
      qtyInitial: lot.qtyInitial.toFixed(4),
      qtyRemaining: lot.qtyRemaining.toFixed(4),
      unitCost: lot.unitCost.toFixed(4),
      stockValue: val.toFixed(2),
    };
  });

  let qtyIn = D(0);
  let qtyOut = D(0);
  for (const m of mutations) {
    const delta = D(m.qtyDelta);
    if (delta.gt(0)) {
      qtyIn = roundQty(qtyIn.add(delta));
    } else if (delta.lt(0)) {
      qtyOut = roundQty(qtyOut.add(delta.abs()));
    }
  }

  const closingQty = currentStockQty;
  const openingQty = roundQty(closingQty.sub(qtyIn).add(qtyOut));

  let running = openingQty;
  const chronologicalMutations = mutations.map((m) => {
    const before = roundQty(running);
    const after = roundQty(before.add(D(m.qtyDelta)));
    running = after;
    const documentCode =
      m.saleInvoice?.sysInvoiceCode ??
      m.purchaseInvoice?.invoiceCode ??
      m.prescription?.prescriptionCode ??
      m.purchaseReturn?.code ??
      m.saleReturn?.code ??
      m.mutationType;

    return {
      id: m.id,
      createdAt: m.createdAt.toISOString(),
      warehouseName: m.warehouse.name,
      mutationType: m.mutationType,
      batchCode: m.stockLot.batchCode,
      expireDate: m.stockLot.expireDate.toISOString().slice(0, 10),
      documentCode,
      balanceBefore: before.toFixed(4),
      qtyDelta: roundQty(D(m.qtyDelta)).toFixed(4),
      balanceAfter: after.toFixed(4),
      unitCost: m.unitCost.toFixed(4),
      notes: m.notes,
    };
  });

  const defaultUnit =
    product.packagingUnits.find((u) => u.isDefault) ?? product.packagingUnits[0];
  const defaultUnitLabel = defaultUnit?.label ?? "Unit";

  return {
    product: {
      id: product.id,
      name: product.name,
      zatAktif: product.zatAktif,
      sku: product.sku,
      barcode: product.barcode,
      drugClassification: product.drugClassification,
      isPrescriptionRequired: product.isPrescriptionRequired,
      rackLocationName: product.rackLocation?.name ?? null,
      stockMinimum: product.stockMinimum,
      stockMaximum: product.stockMaximum,
      priceBuyRef: product.priceBuyRef.toFixed(2),
      priceHet: product.priceHet.toFixed(2),
      defaultUnitLabel,
      units: product.packagingUnits.map((u) => {
        const ratio = D(u.dividend).div(D(u.divisor));
        const tier = product.priceSellTiers.find(
          (t) =>
            t.packagingUnitId === u.id &&
            (t.membershipCode === null || t.membershipCode === ""),
        );
        return {
          id: u.id,
          label: u.label,
          isDefault: u.isDefault,
          dividend: toDecString(u.dividend, 6) ?? "1.000000",
          divisor: toDecString(u.divisor, 6) ?? "1.000000",
          ratioLabel: u.isDefault
            ? "Satuan Dasar"
            : `1 ${u.label} = ${ratio.toDecimalPlaces(2).toString()} ${defaultUnitLabel}`,
          sellPrice: tier ? tier.value.toFixed(2) : null,
        };
      }),
    },
    range,
    from: fromStr,
    to: todayStr,
    warehouseId: warehouseFilter,
    summary: {
      openingQty: openingQty.toFixed(4),
      qtyIn: qtyIn.toFixed(4),
      qtyOut: qtyOut.toFixed(4),
      closingQty: closingQty.toFixed(4),
      currentStockQty: currentStockQty.toFixed(4),
      totalStockValue: totalStockValue.toFixed(2),
      activeBatchCount: fefoLots.length,
      nearestExpireDate: fefoLots[0]?.expireDate ?? null,
    },
    fefoLots,
    mutations: chronologicalMutations.reverse().slice(0, 200),
    warehouses,
  };
}
