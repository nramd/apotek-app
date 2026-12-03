import "server-only";
import {
  ContactType,
  DrugClassification,
  PrescriptionHandlingStatus,
  PriceChannel,
  Prisma,
} from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import type { PageMeta } from "@/lib/api/response";
import { D, roundMoney } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type { SaleListQuery } from "@/lib/validation/selling";
import { listProductBundles } from "@/server/promo/bundles";
import { listProductPromos } from "@/server/promo/discounts";
import type {
  KasirPosLookups,
  SaleInvoiceDetail,
  SaleInvoiceListItem,
} from "@/server/selling/dto";

export async function listSaleInvoices(
  ctx: ApotekContext,
  query: SaleListQuery,
): Promise<{ items: SaleInvoiceListItem[]; meta: PageMeta }> {
  const where: Prisma.SaleInvoiceWhereInput = {
    apotekId: ctx.apotek.id,
    ...(!query.includeVoided ? { isVoided: false } : {}),
    ...(query.q
      ? {
          OR: [
            { sysInvoiceCode: { contains: query.q, mode: "insensitive" } },
            { accessCode: { contains: query.q, mode: "insensitive" } },
            {
              customer: {
                is: { name: { contains: query.q, mode: "insensitive" } },
              },
            },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.pageSize;
  const [total, rows] = await prisma.$transaction([
    prisma.saleInvoice.count({ where }),
    prisma.saleInvoice.findMany({
      where,
      orderBy: { userCreatedAt: "desc" },
      skip,
      take: query.pageSize,
      include: {
        warehouse: { select: { name: true } },
        session: { select: { code: true } },
        customer: { select: { name: true } },
        physician: { select: { name: true } },
        items: { select: { cogsTotal: true } },
        payments: { select: { label: true, amount: true } },
      },
    }),
  ]);

  return {
    items: rows.map((inv) => {
      const totalCogs = inv.items.reduce(
        (acc, item) => acc.add(D(item.cogsTotal)),
        D(0),
      );
      return {
        id: inv.id,
        sysInvoiceCode: inv.sysInvoiceCode,
        accessCode: inv.accessCode,
        sessionCode: inv.session.code,
        warehouseName: inv.warehouse.name,
        customerName: inv.customer?.name ?? null,
        physicianName: inv.physician?.name ?? null,
        grandTotal: inv.grandTotal.toFixed(2),
        totalPayment: inv.totalPayment.toFixed(2),
        changeAmount: inv.changeAmount.toFixed(2),
        totalCogs: totalCogs.toFixed(4),
        itemCount: inv.items.length,
        paymentSummary: inv.payments.map((p) => p.label).join(" + ") || "-",
        userCreatedAt: inv.userCreatedAt.toISOString(),
        isVoided: inv.isVoided,
      };
    }),
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function getSaleInvoiceDetail(
  ctx: ApotekContext,
  id: string,
): Promise<SaleInvoiceDetail> {
  const inv = await prisma.saleInvoice.findFirst({
    where: {
      id,
      apotekId: ctx.apotek.id,
    },
    include: {
      warehouse: { select: { name: true } },
      session: { select: { code: true } },
      customer: { select: { name: true } },
      physician: { select: { name: true } },
      items: {
        include: {
          product: { select: { name: true, sku: true } },
          packagingUnit: { select: { label: true } },
        },
      },
      payments: true,
      mutations: {
        orderBy: { createdAt: "asc" },
        include: {
          product: { select: { name: true } },
          stockLot: { select: { batchCode: true, expireDate: true } },
        },
      },
      ledgerEntries: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!inv) {
    throw new AppError(404, "SALE_NOT_FOUND", "Struk penjualan tidak ditemukan.");
  }

  const totalCogs = inv.items.reduce(
    (acc, item) => acc.add(D(item.cogsTotal)),
    D(0),
  );
  const grossProfit = roundMoney(D(inv.grandTotal).sub(totalCogs));

  return {
    id: inv.id,
    sysInvoiceCode: inv.sysInvoiceCode,
    accessCode: inv.accessCode,
    extInvoiceCode: inv.extInvoiceCode,
    warehouseName: inv.warehouse.name,
    sessionCode: inv.session.code,
    customerId: inv.customerId,
    customerName: inv.customer?.name ?? null,
    physicianId: inv.physicianId,
    physicianName: inv.physician?.name ?? null,
    priceDiscount: inv.priceDiscount.toFixed(2),
    priceDiscountPoint: inv.priceDiscountPoint.toFixed(2),
    additionalCost: inv.additionalCost.toFixed(2),
    roundingCost: inv.roundingCost.toFixed(2),
    priceShipping: inv.priceShipping.toFixed(2),
    priceEmbalase: inv.priceEmbalase.toFixed(2),
    priceService: inv.priceService.toFixed(2),
    voucherCode: inv.voucherCode,
    voucherDiscount: inv.voucherDiscount.toFixed(2),
    grandTotal: inv.grandTotal.toFixed(2),
    totalPayment: inv.totalPayment.toFixed(2),
    changeAmount: inv.changeAmount.toFixed(2),
    totalCogs: totalCogs.toFixed(4),
    grossProfit: grossProfit.toFixed(2),
    notes: inv.notes,
    userCreatedAt: inv.userCreatedAt.toISOString(),
    isVoided: inv.isVoided,
    voidedAt: inv.voidedAt ? inv.voidedAt.toISOString() : null,
    voidedNotes: inv.voidedNotes,
    items: inv.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productName: item.product.name,
      sku: item.product.sku,
      packagingUnitLabel: item.packagingUnit.label,
      qty: item.qty.toFixed(4),
      baseQty: item.baseQty.toFixed(4),
      priceSell: item.priceSell.toFixed(2),
      priceSellPerPackage: item.priceSellPerPackage.toFixed(2),
      subtotalDiscount: item.subtotalDiscount.toFixed(2),
      subtotal: item.subtotal.toFixed(2),
      cogsTotal: item.cogsTotal.toFixed(4),
      notes: item.notes,
    })),
    payments: inv.payments.map((p) => ({
      id: p.id,
      channelId: p.channelId,
      label: p.label,
      amount: p.amount.toFixed(2),
      paymentDueDate: p.paymentDueDate
        ? p.paymentDueDate.toISOString().slice(0, 10)
        : null,
      qrisRef: p.qrisRef,
    })),
    mutations: inv.mutations.map((m) => ({
      id: m.id,
      productId: m.productId,
      productName: m.product.name,
      batchCode: m.stockLot.batchCode,
      expireDate: m.stockLot.expireDate.toISOString().slice(0, 10),
      mutationType: m.mutationType,
      qtyDelta: m.qtyDelta.toFixed(4),
      unitCost: m.unitCost.toFixed(4),
      notes: m.notes,
    })),
    ledgerEntries: inv.ledgerEntries.map((l) => ({
      id: l.id,
      accountPath: l.accountPath,
      debit: l.debit.toFixed(2),
      credit: l.credit.toFixed(2),
      notes: l.notes,
    })),
  };
}

export async function getKasirPosLookups(
  ctx: ApotekContext,
): Promise<KasirPosLookups> {
  const [
    products,
    stockAggs,
    activeLots,
    customers,
    physicians,
    openPrescriptions,
    heldCarts,
    activeBundles,
    activePromos,
  ] = await Promise.all([
      prisma.product.findMany({
        where: {
          apotekId: ctx.apotek.id,
          deletedAt: null,
          allowedToSell: true,
        },
        orderBy: { name: "asc" },
        include: {
          packagingUnits: {
            orderBy: [{ isDefault: "desc" }, { label: "asc" }],
          },
          priceSellTiers: {
            where: { channel: PriceChannel.OFFLINE },
          },
        },
      }),
      prisma.stockLot.groupBy({
        by: ["productId"],
        where: {
          apotekId: ctx.apotek.id,
          warehouseId: ctx.warehouse.id,
          qtyRemaining: { gt: 0 },
        },
        _sum: { qtyRemaining: true },
        _min: { expireDate: true },
      }),
      prisma.stockLot.findMany({
        where: {
          apotekId: ctx.apotek.id,
          warehouseId: ctx.warehouse.id,
          qtyRemaining: { gt: 0 },
        },
        orderBy: [{ expireDate: "asc" }, { suppliedAt: "asc" }],
        select: {
          id: true,
          productId: true,
          batchCode: true,
          expireDate: true,
          qtyRemaining: true,
        },
      }),
      prisma.contact.findMany({
        where: {
          apotekId: ctx.apotek.id,
          contactType: ContactType.CUSTOMER,
          deletedAt: null,
        },
        orderBy: { name: "asc" },
        include: { customerProfile: true },
      }),
      prisma.contact.findMany({
        where: {
          apotekId: ctx.apotek.id,
          contactType: ContactType.PHYSICIAN,
          deletedAt: null,
        },
        orderBy: { name: "asc" },
        include: { physicianProfile: true },
      }),
      prisma.prescription.findMany({
        where: {
          apotekId: ctx.apotek.id,
          handlingStatus: PrescriptionHandlingStatus.OPEN,
        },
        orderBy: { updatedAt: "desc" },
        include: {
          customer: { select: { name: true } },
          physician: { select: { name: true } },
          items: {
            include: {
              product: { select: { name: true, drugClassification: true } },
            },
          },
          concoctions: {
            select: {
              name: true,
              qty: true,
              packagingUnitLabel: true,
              components: {
                select: {
                  product: { select: { drugClassification: true } },
                },
              },
            },
          },
        },
      }),
      prisma.heldSaleCart.findMany({
        where: { apotekId: ctx.apotek.id },
        orderBy: { createdAt: "desc" },
        take: 30,
        include: { customer: { select: { name: true } } },
      }),
      listProductBundles(ctx, { activeOnly: true }),
      listProductPromos(ctx, { activeOnly: true }),
    ]);

  const stockMap = new Map(stockAggs.map((s) => [s.productId, s]));
  const fefoLotsMap = new Map<
    string,
    { id: string; batchCode: string; expireDate: string; qtyRemaining: string }[]
  >();
  for (const lot of activeLots) {
    const arr = fefoLotsMap.get(lot.productId) ?? [];
    if (arr.length < 3) {
      arr.push({
        id: lot.id,
        batchCode: lot.batchCode,
        expireDate: lot.expireDate.toISOString().slice(0, 10),
        qtyRemaining: lot.qtyRemaining.toFixed(4),
      });
      fefoLotsMap.set(lot.productId, arr);
    }
  }

  return {
    warehouse: ctx.warehouse,
    cashierSession: ctx.cashierSession
      ? { id: ctx.cashierSession.id, code: ctx.cashierSession.code }
      : null,
    products: products.map((p) => {
      const agg = stockMap.get(p.id);
      return {
        id: p.id,
        name: p.name,
        sku: p.sku,
        barcode: p.barcode,
        zatAktif: p.zatAktif,
        drugClassification: p.drugClassification,
        isPrescriptionRequired: p.isPrescriptionRequired,
        priceSellType: p.priceSellType,
        stockTotalBase: (agg?._sum.qtyRemaining ?? D(0)).toFixed(4),
        nearestExpireDate: agg?._min.expireDate
          ? agg._min.expireDate.toISOString().slice(0, 10)
          : null,
        fefoLots: fefoLotsMap.get(p.id) ?? [],
        units: p.packagingUnits.map((u) => ({
          id: u.id,
          code: u.code,
          label: u.label,
          isDefault: u.isDefault,
          dividend: u.dividend.toFixed(6),
          divisor: u.divisor.toFixed(6),
        })),
        tiers: p.priceSellTiers.map((t) => ({
          id: t.id,
          packagingUnitId: t.packagingUnitId,
          channel: t.channel,
          value: t.value.toFixed(2),
          minQty: t.minQty,
          membershipCode: t.membershipCode,
        })),
      };
    }),
    customers: customers
      .filter((c) => Boolean(c.customerProfile))
      .map((c) => ({
        id: c.id,
        name: c.name,
        address: c.address,
        contactCode: c.customerProfile!.contactCode,
        medicalRecordCode: c.customerProfile!.medicalRecordCode,
        membershipCode: c.customerProfile!.membershipCode,
        totalReceivableLimit: c.customerProfile!.totalReceivableLimit.toFixed(2),
      })),
    physicians: physicians
      .filter((d) => Boolean(d.physicianProfile))
      .map((d) => ({
        id: d.id,
        name: d.name,
        address: d.address,
        sip: d.physicianProfile!.sip,
        specialization: d.physicianProfile!.specialization,
      })),
    openPrescriptions: openPrescriptions.map((rx) => {
      const parts = [
        ...rx.items.map((i) => i.product.name),
        ...rx.concoctions.map(
          (c) => `${c.name} (${c.qty.toFixed(0)} ${c.packagingUnitLabel})`,
        ),
      ];
      const hasSipnapItem =
        rx.items.some(
          (i) =>
            i.product.drugClassification === DrugClassification.NARKOTIKA ||
            i.product.drugClassification === DrugClassification.PSIKOTROPIKA,
        ) ||
        rx.concoctions.some((c) =>
          c.components.some(
            (comp) =>
              comp.product.drugClassification === DrugClassification.NARKOTIKA ||
              comp.product.drugClassification === DrugClassification.PSIKOTROPIKA,
          ),
        );
      return {
        id: rx.id,
        prescriptionCode: rx.prescriptionCode,
        prescriptionDate: rx.prescriptionDate.toISOString().slice(0, 10),
        name: rx.name,
        customerId: rx.customerId,
        customerName: rx.customer.name,
        physicianId: rx.physicianId,
        physicianName: rx.physician.name,
        grandTotal: rx.grandTotal.toFixed(2),
        summaryText: parts.join(", ") || "-",
        hasSipnapItem,
      };
    }),
    heldCarts: heldCarts.map((h) => ({
      id: h.id,
      code: h.code,
      label: h.label,
      warehouseId: h.warehouseId,
      customerId: h.customerId,
      customerName: h.customer?.name ?? null,
      physicianId: h.physicianId,
      payload:
        typeof h.payload === "object" && h.payload !== null
          ? (h.payload as Record<string, unknown>)
          : {},
      grandTotalPreview: h.grandTotalPreview.toFixed(2),
      itemCount: h.itemCount,
      createdAt: h.createdAt.toISOString(),
    })),
    activeBundles,
    activePromos,
  };
}
