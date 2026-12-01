import "server-only";
import {
  ContactType,
  PurchaseOrderStatus,
  PurchaseOrderType,
} from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D, roundMoney, roundQty } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import type { PurchaseOrderInput } from "@/lib/validation/purchasing";
import type {
  PurchaseOrderDetail,
  PurchaseOrderListItem,
} from "@/server/purchasing/dto";
import { nextSequence } from "@/server/sequence";

export async function listPurchaseOrders(
  ctx: ApotekContext,
  filters?: { q?: string; status?: PurchaseOrderStatus; poType?: PurchaseOrderType },
): Promise<PurchaseOrderListItem[]> {
  const rows = await prisma.purchaseOrder.findMany({
    where: {
      apotekId: ctx.apotek.id,
      ...(filters?.status ? { status: filters.status } : {}),
      ...(filters?.poType ? { poType: filters.poType } : {}),
      ...(filters?.q
        ? {
            OR: [
              { poCode: { contains: filters.q, mode: "insensitive" } },
              { supplier: { is: { name: { contains: filters.q, mode: "insensitive" } } } },
            ],
          }
        : {}),
    },
    orderBy: [{ orderDate: "desc" }, { createdAt: "desc" }],
    take: 100,
    include: {
      supplier: { select: { name: true } },
      warehouse: { select: { name: true } },
      _count: { select: { items: true } },
    },
  });

  return rows.map((po) => ({
    id: po.id,
    poCode: po.poCode,
    poType: po.poType,
    status: po.status,
    supplierId: po.supplierId,
    supplierName: po.supplier.name,
    warehouseName: po.warehouse.name,
    orderDate: po.orderDate.toISOString().slice(0, 10),
    expectedDate: po.expectedDate ? po.expectedDate.toISOString().slice(0, 10) : null,
    estimatedTotal: po.estimatedTotal.toFixed(2),
    itemCount: po._count.items,
  }));
}

export async function getPurchaseOrderDetail(
  ctx: ApotekContext,
  id: string,
): Promise<PurchaseOrderDetail> {
  const po = await prisma.purchaseOrder.findFirst({
    where: { id, apotekId: ctx.apotek.id },
    include: {
      supplier: { select: { name: true, address: true, phone: true } },
      warehouse: { select: { name: true } },
      items: {
        orderBy: { id: "asc" },
        include: {
          product: {
            select: { name: true, sku: true, zatAktif: true, sediaan: true },
          },
          packagingUnit: { select: { label: true } },
        },
      },
    },
  });

  if (!po) {
    throw new AppError(404, "PO_NOT_FOUND", "Surat Pesanan (PO) tidak ditemukan.");
  }

  return {
    id: po.id,
    poCode: po.poCode,
    poType: po.poType,
    status: po.status,
    supplierId: po.supplierId,
    supplierName: po.supplier.name,
    supplierAddress: po.supplier.address,
    supplierPhone: po.supplier.phone,
    warehouseId: po.warehouseId,
    warehouseName: po.warehouse.name,
    orderDate: po.orderDate.toISOString().slice(0, 10),
    expectedDate: po.expectedDate ? po.expectedDate.toISOString().slice(0, 10) : null,
    estimatedTotal: po.estimatedTotal.toFixed(2),
    notes: po.notes,
    items: po.items.map((it) => ({
      id: it.id,
      productId: it.productId,
      productName: it.product.name,
      sku: it.product.sku,
      zatAktif: it.product.zatAktif,
      sediaan: it.product.sediaan,
      packagingUnitId: it.packagingUnitId,
      packagingUnitLabel: it.packagingUnit.label,
      qtyOrdered: it.qtyOrdered.toFixed(4),
      qtyReceived: it.qtyReceived.toFixed(4),
      estimatedUnitPrice: it.estimatedUnitPrice.toFixed(2),
      estimatedSubtotal: it.estimatedSubtotal.toFixed(2),
      notes: it.notes,
    })),
  };
}

export async function createPurchaseOrder(
  ctx: ApotekContext,
  input: PurchaseOrderInput,
): Promise<PurchaseOrderDetail> {
  const yymmdd = input.orderDate.replace(/-/g, "").slice(2);

  const poId = await prisma.$transaction(async (tx) => {
    const [supplier, warehouse] = await Promise.all([
      tx.contact.findFirst({
        where: {
          id: input.supplierId,
          apotekId: ctx.apotek.id,
          contactType: ContactType.SUPPLIER,
          deletedAt: null,
        },
        select: { id: true },
      }),
      tx.warehouse.findFirst({
        where: { id: input.warehouseId, apotekId: ctx.apotek.id, isActive: true },
        select: { id: true },
      }),
    ]);

    if (!supplier) {
      throw new AppError(400, "INVALID_SUPPLIER", "Supplier tidak valid.");
    }
    if (!warehouse) {
      throw new AppError(400, "INVALID_WAREHOUSE", "Gudang tidak valid.");
    }

    const productIds = [...new Set(input.items.map((i) => i.productId))];
    const products = await tx.product.findMany({
      where: { id: { in: productIds }, apotekId: ctx.apotek.id, deletedAt: null },
      include: { packagingUnits: true },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    let estimatedTotal = D(0);
    const preparedItems = input.items.map((raw) => {
      const prod = productMap.get(raw.productId);
      if (!prod) {
        throw new AppError(400, "INVALID_PRODUCT", "Produk pada PO tidak ditemukan.");
      }
      const unit = prod.packagingUnits.find((u) => u.id === raw.packagingUnitId);
      if (!unit) {
        throw new AppError(
          400,
          "INVALID_PACKAGING_UNIT",
          `Satuan untuk "${prod.name}" tidak valid.`,
        );
      }

      const qtyOrdered = roundQty(D(raw.qtyOrdered));
      const estimatedUnitPrice = roundMoney(D(raw.estimatedUnitPrice));
      const estimatedSubtotal = roundMoney(qtyOrdered.mul(estimatedUnitPrice));
      estimatedTotal = roundMoney(estimatedTotal.add(estimatedSubtotal));

      return {
        productId: prod.id,
        packagingUnitId: unit.id,
        qtyOrdered,
        estimatedUnitPrice,
        estimatedSubtotal,
        notes: raw.notes ?? null,
      };
    });

    const seq = await nextSequence(tx, ctx.apotek.id, `PO-${yymmdd}`);
    const poCode = `PO-${yymmdd}-${String(seq).padStart(3, "0")}`;

    const created = await tx.purchaseOrder.create({
      data: {
        apotekId: ctx.apotek.id,
        poCode,
        poType: input.poType,
        status: input.status,
        supplierId: supplier.id,
        warehouseId: warehouse.id,
        orderDate: new Date(`${input.orderDate}T00:00:00.000Z`),
        expectedDate: input.expectedDate
          ? new Date(`${input.expectedDate}T00:00:00.000Z`)
          : null,
        estimatedTotal,
        notes: input.notes ?? null,
        createdByUserId: ctx.userId,
        items: { create: preparedItems },
      },
      select: { id: true },
    });

    return created.id;
  });

  return getPurchaseOrderDetail(ctx, poId);
}

export async function updatePurchaseOrderStatus(
  ctx: ApotekContext,
  id: string,
  nextStatus: "SENT" | "CANCELLED",
): Promise<PurchaseOrderDetail> {
  await prisma.$transaction(async (tx) => {
    const po = await tx.purchaseOrder.findFirst({
      where: { id, apotekId: ctx.apotek.id },
      include: { items: { select: { qtyReceived: true } } },
    });
    if (!po) {
      throw new AppError(404, "PO_NOT_FOUND", "Surat Pesanan tidak ditemukan.");
    }

    if (nextStatus === "SENT") {
      if (po.status !== PurchaseOrderStatus.DRAFT) {
        throw new AppError(409, "INVALID_STATUS", "Hanya PO berstatus DRAFT yang dapat dikirim.");
      }
    } else if (nextStatus === "CANCELLED") {
      if (
        po.status !== PurchaseOrderStatus.DRAFT &&
        po.status !== PurchaseOrderStatus.SENT
      ) {
        throw new AppError(
          409,
          "INVALID_STATUS",
          "PO yang sudah mulai diterima atau dibatalkan tidak dapat dibatalkan.",
        );
      }
      if (po.items.some((it) => D(it.qtyReceived).gt(0))) {
        throw new AppError(
          409,
          "PO_ALREADY_RECEIVED",
          "PO sudah memiliki penerimaan barang sehingga tidak dapat dibatalkan.",
        );
      }
    }

    await tx.purchaseOrder.update({
      where: { id },
      data: { status: nextStatus },
    });
  });

  return getPurchaseOrderDetail(ctx, id);
}
