import "server-only";
import { Prisma } from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { prisma } from "@/lib/prisma";
import type {
  CategoryInput,
  CustomerCategoryInput,
  RackLocationInput,
  TaxInput,
  UnitCatalogInput,
  WarehouseInput,
} from "@/lib/validation/master";
import type {
  CategoryDto,
  CustomerCategoryDto,
  RackLocationDto,
  TaxDto,
  UnitCatalogDto,
  WarehouseDto,
} from "./queries";

function slugifyCode(raw: string, prefix = ""): string {
  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `${prefix}${slug || "item"}`;
}

// ============================================================================
// KATEGORI PRODUK
// ============================================================================

export async function updateCategory(
  ctx: ApotekContext,
  id: string,
  input: CategoryInput,
): Promise<CategoryDto> {
  const existing = await prisma.category.findFirst({
    where: { id, apotekId: ctx.apotek.id },
  });
  if (!existing) {
    throw new AppError(404, "CATEGORY_NOT_FOUND", "Kategori tidak ditemukan.");
  }

  const updated = await prisma.category.update({
    where: { id },
    data: { name: input.name },
    include: { _count: { select: { products: true } } },
  });
  return {
    id: updated.id,
    name: updated.name,
    productCount: updated._count.products,
  };
}

export async function deleteCategory(ctx: ApotekContext, id: string) {
  const existing = await prisma.category.findFirst({
    where: { id, apotekId: ctx.apotek.id },
    include: { _count: { select: { products: true } } },
  });
  if (!existing) {
    throw new AppError(404, "CATEGORY_NOT_FOUND", "Kategori tidak ditemukan.");
  }
  if (existing._count.products > 0) {
    throw new AppError(
      409,
      "CATEGORY_IN_USE",
      `Kategori "${existing.name}" masih digunakan oleh ${existing._count.products} produk.`,
    );
  }
  await prisma.category.delete({ where: { id } });
  return { id };
}

// ============================================================================
// SATUAN KEMASAN (UnitCatalog)
// ============================================================================

export async function createUnitCatalog(
  ctx: ApotekContext,
  input: UnitCatalogInput,
): Promise<UnitCatalogDto> {
  const code = input.code || slugifyCode(input.label, "key_");
  return prisma.unitCatalog.create({
    data: {
      apotekId: ctx.apotek.id,
      code,
      label: input.label,
      isActive: input.isActive,
    },
    select: { id: true, code: true, label: true, isActive: true },
  });
}

export async function updateUnitCatalog(
  ctx: ApotekContext,
  id: string,
  input: UnitCatalogInput,
): Promise<UnitCatalogDto> {
  const existing = await prisma.unitCatalog.findFirst({
    where: { id, apotekId: ctx.apotek.id },
  });
  if (!existing) {
    throw new AppError(404, "UNIT_NOT_FOUND", "Satuan tidak ditemukan.");
  }
  return prisma.unitCatalog.update({
    where: { id },
    data: {
      label: input.label,
      isActive: input.isActive,
      ...(input.code ? { code: input.code } : {}),
    },
    select: { id: true, code: true, label: true, isActive: true },
  });
}

export async function deleteUnitCatalog(ctx: ApotekContext, id: string) {
  const existing = await prisma.unitCatalog.findFirst({
    where: { id, apotekId: ctx.apotek.id },
  });
  if (!existing) {
    throw new AppError(404, "UNIT_NOT_FOUND", "Satuan tidak ditemukan.");
  }
  await prisma.unitCatalog.delete({ where: { id } });
  return { id };
}

// ============================================================================
// GUDANG (Warehouse)
// ============================================================================

export async function createWarehouse(
  ctx: ApotekContext,
  input: WarehouseInput,
): Promise<WarehouseDto> {
  return prisma.$transaction(async (tx) => {
    if (input.isDefault) {
      if (!input.isActive) {
        throw new AppError(
          400,
          "DEFAULT_WAREHOUSE_MUST_BE_ACTIVE",
          "Gudang default harus berstatus aktif.",
        );
      }
      await tx.warehouse.updateMany({
        where: { apotekId: ctx.apotek.id, isDefault: true },
        data: { isDefault: false },
      });
    }

    const created = await tx.warehouse.create({
      data: {
        apotekId: ctx.apotek.id,
        code: input.code ?? null,
        name: input.name,
        isDefault: input.isDefault,
        isActive: input.isActive,
      },
      include: {
        _count: {
          select: {
            rackLocations: true,
            stockLots: { where: { qtyRemaining: { gt: 0 } } },
          },
        },
      },
    });

    return {
      id: created.id,
      code: created.code,
      name: created.name,
      isDefault: created.isDefault,
      isActive: created.isActive,
      rackCount: created._count.rackLocations,
      activeLotCount: created._count.stockLots,
    };
  });
}

export async function updateWarehouse(
  ctx: ApotekContext,
  id: string,
  input: WarehouseInput,
): Promise<WarehouseDto> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.warehouse.findFirst({
      where: { id, apotekId: ctx.apotek.id },
    });
    if (!existing) {
      throw new AppError(404, "WAREHOUSE_NOT_FOUND", "Gudang tidak ditemukan.");
    }

    if (existing.isDefault && !input.isDefault) {
      throw new AppError(
        409,
        "CANNOT_UNSET_DEFAULT_WAREHOUSE",
        "Pilih gudang lain sebagai default terlebih dahulu sebelum mencabut status default gudang ini.",
      );
    }
    if ((existing.isDefault || input.isDefault) && !input.isActive) {
      throw new AppError(
        409,
        "DEFAULT_WAREHOUSE_MUST_BE_ACTIVE",
        "Gudang default tidak boleh dinonaktifkan.",
      );
    }

    if (input.isDefault) {
      await tx.warehouse.updateMany({
        where: { apotekId: ctx.apotek.id, id: { not: id }, isDefault: true },
        data: { isDefault: false },
      });
    }

    const updated = await tx.warehouse.update({
      where: { id },
      data: {
        code: input.code ?? null,
        name: input.name,
        isDefault: input.isDefault,
        isActive: input.isActive,
      },
      include: {
        _count: {
          select: {
            rackLocations: true,
            stockLots: { where: { qtyRemaining: { gt: 0 } } },
          },
        },
      },
    });

    return {
      id: updated.id,
      code: updated.code,
      name: updated.name,
      isDefault: updated.isDefault,
      isActive: updated.isActive,
      rackCount: updated._count.rackLocations,
      activeLotCount: updated._count.stockLots,
    };
  });
}

export async function deleteWarehouse(ctx: ApotekContext, id: string) {
  const existing = await prisma.warehouse.findFirst({
    where: { id, apotekId: ctx.apotek.id },
    include: {
      _count: {
        select: {
          rackLocations: true,
          stockLots: true,
          purchaseInvoices: true,
          saleInvoices: true,
        },
      },
    },
  });
  if (!existing) {
    throw new AppError(404, "WAREHOUSE_NOT_FOUND", "Gudang tidak ditemukan.");
  }
  if (existing.isDefault) {
    throw new AppError(
      409,
      "CANNOT_DELETE_DEFAULT_WAREHOUSE",
      "Gudang default aktif tidak dapat dihapus.",
    );
  }
  const usageTotal =
    existing._count.rackLocations +
    existing._count.stockLots +
    existing._count.purchaseInvoices +
    existing._count.saleInvoices;
  if (usageTotal > 0) {
    throw new AppError(
      409,
      "WAREHOUSE_IN_USE",
      "Gudang masih memiliki rak, stok batch, atau riwayat transaksi.",
    );
  }
  await prisma.warehouse.delete({ where: { id } });
  return { id };
}

// ============================================================================
// RAK PENYIMPANAN (RackLocation)
// ============================================================================

export async function createRack(
  ctx: ApotekContext,
  input: RackLocationInput,
): Promise<RackLocationDto> {
  const warehouse = await prisma.warehouse.findFirst({
    where: { id: input.warehouseId, apotekId: ctx.apotek.id },
  });
  if (!warehouse) {
    throw new AppError(404, "WAREHOUSE_NOT_FOUND", "Gudang tidak ditemukan.");
  }

  const code = input.code || slugifyCode(input.name);
  const created = await prisma.rackLocation.create({
    data: {
      warehouseId: warehouse.id,
      code,
      name: input.name,
    },
    include: {
      warehouse: { select: { name: true } },
      _count: { select: { products: true } },
    },
  });

  return {
    id: created.id,
    warehouseId: created.warehouseId,
    warehouseName: created.warehouse.name,
    code: created.code,
    name: created.name,
    productCount: created._count.products,
  };
}

export async function updateRack(
  ctx: ApotekContext,
  id: string,
  input: RackLocationInput,
): Promise<RackLocationDto> {
  const existing = await prisma.rackLocation.findFirst({
    where: { id, warehouse: { apotekId: ctx.apotek.id } },
  });
  if (!existing) {
    throw new AppError(404, "RACK_NOT_FOUND", "Rak tidak ditemukan.");
  }

  const warehouse = await prisma.warehouse.findFirst({
    where: { id: input.warehouseId, apotekId: ctx.apotek.id },
  });
  if (!warehouse) {
    throw new AppError(404, "WAREHOUSE_NOT_FOUND", "Gudang tujuan tidak valid.");
  }

  const updated = await prisma.rackLocation.update({
    where: { id },
    data: {
      warehouseId: warehouse.id,
      name: input.name,
      ...(input.code ? { code: input.code } : {}),
    },
    include: {
      warehouse: { select: { name: true } },
      _count: { select: { products: true } },
    },
  });

  return {
    id: updated.id,
    warehouseId: updated.warehouseId,
    warehouseName: updated.warehouse.name,
    code: updated.code,
    name: updated.name,
    productCount: updated._count.products,
  };
}

export async function deleteRack(ctx: ApotekContext, id: string) {
  const existing = await prisma.rackLocation.findFirst({
    where: { id, warehouse: { apotekId: ctx.apotek.id } },
    include: { _count: { select: { products: true } } },
  });
  if (!existing) {
    throw new AppError(404, "RACK_NOT_FOUND", "Rak tidak ditemukan.");
  }
  if (existing._count.products > 0) {
    throw new AppError(
      409,
      "RACK_IN_USE",
      `Rak "${existing.name}" masih digunakan oleh ${existing._count.products} produk.`,
    );
  }
  await prisma.rackLocation.delete({ where: { id } });
  return { id };
}

// ============================================================================
// KATEGORI PELANGGAN (CustomerCategory)
// ============================================================================

export async function createCustomerCategory(
  ctx: ApotekContext,
  input: CustomerCategoryInput,
): Promise<CustomerCategoryDto> {
  const created = await prisma.customerCategory.create({
    data: {
      apotekId: ctx.apotek.id,
      code: input.code,
      name: input.name,
      defaultDiscountPercent: new Prisma.Decimal(input.defaultDiscountPercent),
      notes: input.notes ?? null,
      isActive: input.isActive,
    },
  });
  return {
    id: created.id,
    code: created.code,
    name: created.name,
    defaultDiscountPercent: created.defaultDiscountPercent.toFixed(2),
    notes: created.notes,
    isActive: created.isActive,
  };
}

export async function updateCustomerCategory(
  ctx: ApotekContext,
  id: string,
  input: CustomerCategoryInput,
): Promise<CustomerCategoryDto> {
  const existing = await prisma.customerCategory.findFirst({
    where: { id, apotekId: ctx.apotek.id },
  });
  if (!existing) {
    throw new AppError(
      404,
      "CUSTOMER_CATEGORY_NOT_FOUND",
      "Kategori pelanggan tidak ditemukan.",
    );
  }

  const updated = await prisma.customerCategory.update({
    where: { id },
    data: {
      code: input.code,
      name: input.name,
      defaultDiscountPercent: new Prisma.Decimal(input.defaultDiscountPercent),
      notes: input.notes ?? null,
      isActive: input.isActive,
    },
  });
  return {
    id: updated.id,
    code: updated.code,
    name: updated.name,
    defaultDiscountPercent: updated.defaultDiscountPercent.toFixed(2),
    notes: updated.notes,
    isActive: updated.isActive,
  };
}

export async function deleteCustomerCategory(ctx: ApotekContext, id: string) {
  const existing = await prisma.customerCategory.findFirst({
    where: { id, apotekId: ctx.apotek.id },
  });
  if (!existing) {
    throw new AppError(
      404,
      "CUSTOMER_CATEGORY_NOT_FOUND",
      "Kategori pelanggan tidak ditemukan.",
    );
  }
  await prisma.customerCategory.delete({ where: { id } });
  return { id };
}

// ============================================================================
// MASTER PAJAK (Tax)
// ============================================================================

export async function createTax(
  ctx: ApotekContext,
  input: TaxInput,
): Promise<TaxDto> {
  const created = await prisma.tax.create({
    data: {
      apotekId: ctx.apotek.id,
      code: input.code,
      label: input.label,
      percentage: new Prisma.Decimal(input.percentage),
      accountPathForSales: input.accountPathForSales ?? null,
      accountPathForPurchase: input.accountPathForPurchase ?? null,
      notes: input.notes ?? null,
      isActive: input.isActive,
    },
  });
  return {
    id: created.id,
    code: created.code,
    label: created.label,
    percentage: created.percentage.toFixed(2),
    accountPathForSales: created.accountPathForSales,
    accountPathForPurchase: created.accountPathForPurchase,
    notes: created.notes,
    isActive: created.isActive,
  };
}

export async function updateTax(
  ctx: ApotekContext,
  id: string,
  input: TaxInput,
): Promise<TaxDto> {
  const existing = await prisma.tax.findFirst({
    where: { id, apotekId: ctx.apotek.id, deletedAt: null },
  });
  if (!existing) {
    throw new AppError(404, "TAX_NOT_FOUND", "Data pajak tidak ditemukan.");
  }

  const updated = await prisma.tax.update({
    where: { id },
    data: {
      code: input.code,
      label: input.label,
      percentage: new Prisma.Decimal(input.percentage),
      accountPathForSales: input.accountPathForSales ?? null,
      accountPathForPurchase: input.accountPathForPurchase ?? null,
      notes: input.notes ?? null,
      isActive: input.isActive,
    },
  });
  return {
    id: updated.id,
    code: updated.code,
    label: updated.label,
    percentage: updated.percentage.toFixed(2),
    accountPathForSales: updated.accountPathForSales,
    accountPathForPurchase: updated.accountPathForPurchase,
    notes: updated.notes,
    isActive: updated.isActive,
  };
}

export async function deleteTax(ctx: ApotekContext, id: string) {
  const existing = await prisma.tax.findFirst({
    where: { id, apotekId: ctx.apotek.id, deletedAt: null },
  });
  if (!existing) {
    throw new AppError(404, "TAX_NOT_FOUND", "Data pajak tidak ditemukan.");
  }
  await prisma.tax.update({
    where: { id },
    data: { deletedAt: new Date(), isActive: false },
  });
  return { id };
}
