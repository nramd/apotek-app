import "server-only";
import type { ApotekContext } from "@/lib/apotek-context";
import { prisma } from "@/lib/prisma";

export type CategoryDto = {
  id: string;
  name: string;
  productCount: number;
};

export type UnitCatalogDto = {
  id: string;
  code: string;
  label: string;
  isActive: boolean;
};

export type WarehouseDto = {
  id: string;
  code: string | null;
  name: string;
  isDefault: boolean;
  isActive: boolean;
  rackCount: number;
  activeLotCount: number;
};

export type RackLocationDto = {
  id: string;
  warehouseId: string;
  warehouseName: string;
  code: string;
  name: string;
  productCount: number;
};

export type CustomerCategoryDto = {
  id: string;
  code: string;
  name: string;
  defaultDiscountPercent: string;
  notes: string | null;
  isActive: boolean;
};

export type TaxDto = {
  id: string;
  code: string;
  label: string;
  percentage: string;
  accountPathForSales: string | null;
  accountPathForPurchase: string | null;
  notes: string | null;
  isActive: boolean;
};

export async function listCategories(ctx: ApotekContext): Promise<CategoryDto[]> {
  const rows = await prisma.category.findMany({
    where: { apotekId: ctx.apotek.id },
    orderBy: { name: "asc" },
    include: { _count: { select: { products: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    productCount: r._count.products,
  }));
}

export async function listUnitCatalogs(
  ctx: ApotekContext,
): Promise<UnitCatalogDto[]> {
  const rows = await prisma.unitCatalog.findMany({
    where: { apotekId: ctx.apotek.id },
    orderBy: { label: "asc" },
    select: { id: true, code: true, label: true, isActive: true },
  });
  return rows;
}

export async function listWarehouses(ctx: ApotekContext): Promise<WarehouseDto[]> {
  const rows = await prisma.warehouse.findMany({
    where: { apotekId: ctx.apotek.id },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    include: {
      _count: {
        select: {
          rackLocations: true,
          stockLots: { where: { qtyRemaining: { gt: 0 } } },
        },
      },
    },
  });
  return rows.map((w) => ({
    id: w.id,
    code: w.code,
    name: w.name,
    isDefault: w.isDefault,
    isActive: w.isActive,
    rackCount: w._count.rackLocations,
    activeLotCount: w._count.stockLots,
  }));
}

export async function listRacks(ctx: ApotekContext): Promise<RackLocationDto[]> {
  const rows = await prisma.rackLocation.findMany({
    where: { warehouse: { apotekId: ctx.apotek.id } },
    orderBy: [{ warehouse: { name: "asc" } }, { name: "asc" }],
    include: {
      warehouse: { select: { name: true } },
      _count: { select: { products: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    warehouseId: r.warehouseId,
    warehouseName: r.warehouse.name,
    code: r.code,
    name: r.name,
    productCount: r._count.products,
  }));
}

export async function listCustomerCategories(
  ctx: ApotekContext,
): Promise<CustomerCategoryDto[]> {
  const rows = await prisma.customerCategory.findMany({
    where: { apotekId: ctx.apotek.id },
    orderBy: { name: "asc" },
  });
  return rows.map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    defaultDiscountPercent: c.defaultDiscountPercent.toFixed(2),
    notes: c.notes,
    isActive: c.isActive,
  }));
}

export async function listTaxes(ctx: ApotekContext): Promise<TaxDto[]> {
  const rows = await prisma.tax.findMany({
    where: { apotekId: ctx.apotek.id, deletedAt: null },
    orderBy: [{ percentage: "desc" }, { label: "asc" }],
  });
  return rows.map((t) => ({
    id: t.id,
    code: t.code,
    label: t.label,
    percentage: t.percentage.toFixed(2),
    accountPathForSales: t.accountPathForSales,
    accountPathForPurchase: t.accountPathForPurchase,
    notes: t.notes,
    isActive: t.isActive,
  }));
}
