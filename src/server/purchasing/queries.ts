import "server-only";
import {
  ContactType,
  PaymentMethod,
  Prisma,
  PurchaseInvoiceStatus,
  PurchaseOrderStatus,
} from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import type { PageMeta } from "@/lib/api/response";
import { D, roundMoney } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type { PurchaseListQuery } from "@/lib/validation/purchasing";
import type {
  PurchaseFormLookups,
  PurchaseInvoiceDetail,
  PurchaseInvoiceListItem,
} from "@/server/purchasing/dto";

export async function listPurchaseInvoices(
  ctx: ApotekContext,
  query: PurchaseListQuery,
): Promise<{ items: PurchaseInvoiceListItem[]; meta: PageMeta }> {
  const where: Prisma.PurchaseInvoiceWhereInput = {
    apotekId: ctx.apotek.id,
    ...(!query.includeVoided ? { isVoided: false } : {}),
    ...(query.paymentMethod ? { paymentMethod: query.paymentMethod } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.q
      ? {
          OR: [
            { invoiceCode: { contains: query.q, mode: "insensitive" } },
            { poCode: { contains: query.q, mode: "insensitive" } },
            {
              supplier: {
                is: { name: { contains: query.q, mode: "insensitive" } },
              },
            },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.pageSize;
  const [total, invoices] = await prisma.$transaction([
    prisma.purchaseInvoice.count({ where }),
    prisma.purchaseInvoice.findMany({
      where,
      orderBy: [{ invoiceDate: "desc" }, { createdAt: "desc" }],
      skip,
      take: query.pageSize,
      include: {
        supplier: { select: { name: true } },
        warehouse: { select: { name: true } },
        _count: { select: { items: true } },
      },
    }),
  ]);

  return {
    items: invoices.map((inv) => ({
      id: inv.id,
      invoiceCode: inv.invoiceCode,
      poCode: inv.poCode,
      purchaseOrderId: inv.purchaseOrderId,
      status: inv.status,
      supplierId: inv.supplierId,
      supplierName: inv.supplier.name,
      warehouseName: inv.warehouse.name,
      invoiceDate: inv.invoiceDate.toISOString().slice(0, 10),
      suppliedAt: inv.suppliedAt.toISOString().slice(0, 10),
      paymentMethod: inv.paymentMethod,
      paymentDayTerm: inv.paymentDayTerm,
      paymentDueDate: inv.paymentDueDate.toISOString().slice(0, 10),
      taxType: inv.taxType,
      grandTotal: inv.grandTotal.toFixed(2),
      itemCount: inv._count.items,
      isVoided: inv.isVoided,
    })),
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function getPurchaseInvoiceDetail(
  ctx: ApotekContext,
  id: string,
): Promise<PurchaseInvoiceDetail> {
  const invoice = await prisma.purchaseInvoice.findFirst({
    where: {
      id,
      apotekId: ctx.apotek.id,
    },
    include: {
      supplier: { select: { name: true } },
      warehouse: { select: { name: true } },
      session: { select: { code: true } },
      items: {
        include: {
          product: { select: { name: true, sku: true } },
          packagingUnit: { select: { label: true } },
          basePackagingUnit: { select: { label: true } },
          tax: { select: { label: true } },
          stockLot: { select: { qtyRemaining: true } },
        },
      },
      taxes: true,
      ledgerEntries: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!invoice) {
    throw new AppError(
      404,
      "PURCHASE_NOT_FOUND",
      "Faktur pembelian tidak ditemukan.",
    );
  }

  return {
    id: invoice.id,
    invoiceCode: invoice.invoiceCode,
    extInvoiceCode: invoice.extInvoiceCode,
    poCode: invoice.poCode,
    purchaseOrderId: invoice.purchaseOrderId,
    status: invoice.status,
    invoiceImagesSrc: invoice.invoiceImagesSrc,
    supplierId: invoice.supplierId,
    supplierName: invoice.supplier.name,
    warehouseId: invoice.warehouseId,
    warehouseName: invoice.warehouse.name,
    sessionCode: invoice.session?.code ?? null,
    invoiceDate: invoice.invoiceDate.toISOString().slice(0, 10),
    suppliedAt: invoice.suppliedAt.toISOString().slice(0, 10),
    paymentMethod: invoice.paymentMethod,
    paymentDayTerm: invoice.paymentDayTerm,
    paymentDueDate: invoice.paymentDueDate.toISOString().slice(0, 10),
    taxType: invoice.taxType,
    enablePkpCalculation: invoice.enablePkpCalculation,
    discountType: invoice.discountType,
    discountPercentage: invoice.discountPercentage.toFixed(2),
    discountValue: invoice.discountValue.toFixed(2),
    additionalCostValue: invoice.additionalCostValue.toFixed(2),
    cashbackValue: invoice.cashbackValue.toFixed(2),
    productTotalValue: invoice.productTotalValue.toFixed(2),
    grandTotal: invoice.grandTotal.toFixed(2),
    notes: invoice.notes,
    isVoided: invoice.isVoided,
    voidedAt: invoice.voidedAt ? invoice.voidedAt.toISOString() : null,
    voidedNotes: invoice.voidedNotes,
    items: invoice.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productName: item.product.name,
      sku: item.product.sku,
      packagingUnitId: item.packagingUnitId,
      packagingUnitLabel: item.packagingUnit.label,
      basePackagingUnitLabel: item.basePackagingUnit.label,
      qty: item.qty.toFixed(4),
      unitDividend: item.unitDividend.toFixed(6),
      unitDivisor: item.unitDivisor.toFixed(6),
      baseQty: item.baseQty.toFixed(4),
      baseValue: item.baseValue.toFixed(2),
      cogsValue: item.cogsValue.toFixed(4),
      discountType: item.discountType,
      discountPercentage: item.discountPercentage.toFixed(2),
      discountValue: item.discountValue.toFixed(2),
      taxLabel: item.tax?.label ?? null,
      taxPercentage: item.taxPercentage.toFixed(2),
      unitTaxValue: item.unitTaxValue.toFixed(6),
      lineTaxValue: item.lineTaxValue.toFixed(4),
      subtotalValue: item.subtotalValue.toFixed(2),
      batchCode: item.batchCode,
      expireDate: item.expireDate.toISOString().slice(0, 10),
      lotQtyRemaining: item.stockLot
        ? item.stockLot.qtyRemaining.toFixed(4)
        : null,
    })),
    taxes: invoice.taxes.map((t) => ({
      id: t.id,
      label: t.label,
      percentage: t.percentage.toFixed(2),
      dppValue: t.dppValue.toFixed(4),
      taxValue: t.taxValue.toFixed(4),
    })),
    ledgerEntries: invoice.ledgerEntries.map((l) => ({
      id: l.id,
      accountPath: l.accountPath,
      debit: l.debit.toFixed(2),
      credit: l.credit.toFixed(2),
      notes: l.notes,
    })),
  };
}

export async function getPurchaseFormLookups(
  ctx: ApotekContext,
): Promise<PurchaseFormLookups> {
  const [suppliers, warehouses, taxes, products] = await Promise.all([
    prisma.contact.findMany({
      where: {
        apotekId: ctx.apotek.id,
        contactType: ContactType.SUPPLIER,
        deletedAt: null,
      },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        supplierProfile: {
          select: {
            pbfCode: true,
            creditPaymentDueInDays: true,
          },
        },
      },
    }),
    prisma.warehouse.findMany({
      where: {
        apotekId: ctx.apotek.id,
        isActive: true,
      },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      select: { id: true, name: true, isDefault: true },
    }),
    prisma.tax.findMany({
      where: {
        apotekId: ctx.apotek.id,
        isActive: true,
        deletedAt: null,
      },
      orderBy: { percentage: "desc" },
      select: { id: true, code: true, label: true, percentage: true },
    }),
    prisma.product.findMany({
      where: {
        apotekId: ctx.apotek.id,
        deletedAt: null,
      },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        sku: true,
        barcode: true,
        taxId: true,
        priceBuyRef: true,
        packagingUnits: {
          orderBy: [{ isDefault: "desc" }, { label: "asc" }],
          select: {
            id: true,
            code: true,
            label: true,
            isDefault: true,
            dividend: true,
            divisor: true,
          },
        },
      },
    }),
  ]);

  return {
    suppliers: suppliers.map((s) => ({
      id: s.id,
      name: s.name,
      pbfCode: s.supplierProfile?.pbfCode ?? null,
      creditPaymentDueInDays: s.supplierProfile?.creditPaymentDueInDays ?? 0,
    })),
    warehouses,
    taxes: taxes.map((t) => ({
      id: t.id,
      code: t.code,
      label: t.label,
      percentage: t.percentage.toFixed(2),
    })),
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      taxId: p.taxId,
      priceBuyRef: p.priceBuyRef.toFixed(2),
      units: p.packagingUnits.map((u) => ({
        id: u.id,
        code: u.code,
        label: u.label,
        isDefault: u.isDefault,
        dividend: u.dividend.toFixed(6),
        divisor: u.divisor.toFixed(6),
      })),
    })),
  };
}

export type PurchaseWorkspaceSummary = {
  monthInvoiceCount: number;
  monthTotalValue: string;
  draftCount: number;
  creditDueSoonCount: number;
  openPoCount: number;
};

export async function getPurchaseWorkspaceSummary(
  ctx: ApotekContext,
): Promise<PurchaseWorkspaceSummary> {
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const monthStart = new Date(`${todayStr.slice(0, 7)}-01T00:00:00.000+07:00`);
  const in7Days = new Date(`${todayStr}T23:59:59.999+07:00`);
  in7Days.setUTCDate(in7Days.getUTCDate() + 7);

  const [monthAgg, draftCount, creditDueSoonCount, openPoCount] =
    await Promise.all([
      prisma.purchaseInvoice.aggregate({
        where: {
          apotekId: ctx.apotek.id,
          isVoided: false,
          status: PurchaseInvoiceStatus.POSTED,
          invoiceDate: { gte: monthStart },
        },
        _count: { _all: true },
        _sum: { grandTotal: true },
      }),
      prisma.purchaseInvoice.count({
        where: {
          apotekId: ctx.apotek.id,
          isVoided: false,
          status: PurchaseInvoiceStatus.DRAFT,
        },
      }),
      prisma.purchaseInvoice.count({
        where: {
          apotekId: ctx.apotek.id,
          isVoided: false,
          status: PurchaseInvoiceStatus.POSTED,
          paymentMethod: PaymentMethod.KREDIT,
          paymentDueDate: { lte: in7Days },
        },
      }),
      prisma.purchaseOrder.count({
        where: {
          apotekId: ctx.apotek.id,
          status: {
            in: [PurchaseOrderStatus.SENT, PurchaseOrderStatus.PARTIAL_RECEIVED],
          },
        },
      }),
    ]);

  return {
    monthInvoiceCount: monthAgg._count._all,
    monthTotalValue: roundMoney(D(monthAgg._sum.grandTotal ?? 0)).toFixed(2),
    draftCount,
    creditDueSoonCount,
    openPoCount,
  };
}
