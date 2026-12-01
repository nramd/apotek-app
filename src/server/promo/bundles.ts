import "server-only";
import { PriceChannel, Prisma } from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { D, roundMoney, roundQty } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { resolveSellTierPrice } from "@/lib/selling-pricing";
import type { ProductBundleCreateInput } from "@/lib/validation/promo";
import type { ProductBundleDto } from "@/server/promo/dto";

function formatWibDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(d);
}

export async function listProductBundles(
  ctx: ApotekContext,
  opts?: { activeOnly?: boolean },
): Promise<ProductBundleDto[]> {
  const now = new Date();
  const rows = await prisma.productBundle.findMany({
    where: {
      apotekId: ctx.apotek.id,
      ...(opts?.activeOnly
        ? {
            isActive: true,
            AND: [
              { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
              { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
            ],
          }
        : {}),
    },
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    include: {
      items: {
        orderBy: { id: "asc" },
        include: {
          product: {
            include: {
              packagingUnits: true,
              priceSellTiers: { where: { channel: PriceChannel.OFFLINE } },
            },
          },
          packagingUnit: true,
        },
      },
    },
  });

  return rows
    .filter((b) =>
      opts?.activeOnly
        ? b.quota === null || b.usedCount < b.quota
        : true,
    )
    .map((b) => {
      let regularTotal = D(0);
      const mappedItems = b.items.map((it) => {
        const resolved = resolveSellTierPrice({
          priceSellType: it.product.priceSellType,
          unit: it.packagingUnit,
          allUnits: it.product.packagingUnits.map((u) => ({
            id: u.id,
            code: u.code,
            label: u.label,
            isDefault: u.isDefault,
            dividend: u.dividend.toString(),
            divisor: u.divisor.toString(),
          })),
          tiers: it.product.priceSellTiers.map((t) => ({
            id: t.id,
            packagingUnitId: t.packagingUnitId,
            channel: t.channel,
            value: t.value.toString(),
            minQty: t.minQty,
            membershipCode: t.membershipCode,
          })),
          qty: it.qty,
        });
        const regSub = roundMoney(resolved.priceSellPerPackage.mul(D(it.qty)));
        regularTotal = roundMoney(regularTotal.add(regSub));

        return {
          id: it.id,
          productId: it.productId,
          productName: it.product.name,
          sku: it.product.sku,
          packagingUnitId: it.packagingUnitId,
          packagingUnitLabel: it.packagingUnit.label,
          qty: it.qty.toFixed(4),
          regularSubtotal: regSub.toFixed(2),
        };
      });

      const bundlePrice = D(b.bundlePrice);
      const savings = Prisma.Decimal.max(
        D(0),
        roundMoney(regularTotal.sub(bundlePrice)),
      );

      return {
        id: b.id,
        code: b.code,
        name: b.name,
        description: b.description,
        bundlePrice: bundlePrice.toFixed(2),
        regularTotal: regularTotal.toFixed(2),
        savingsAmount: savings.toFixed(2),
        startsAt: b.startsAt ? formatWibDate(b.startsAt) : null,
        endsAt: b.endsAt ? formatWibDate(b.endsAt) : null,
        quota: b.quota,
        usedCount: b.usedCount,
        isActive: b.isActive,
        items: mappedItems,
      };
    });
}

export async function createProductBundle(
  ctx: ApotekContext,
  input: ProductBundleCreateInput,
): Promise<ProductBundleDto> {
  const createdId = await prisma.$transaction(async (tx) => {
    const dup = await tx.productBundle.findUnique({
      where: { apotekId_code: { apotekId: ctx.apotek.id, code: input.code } },
      select: { id: true },
    });
    if (dup) {
      throw new AppError(
        409,
        "DUPLICATE_CODE",
        `Kode paket bundling "${input.code}" sudah digunakan.`,
      );
    }

    const productIds = [...new Set(input.items.map((i) => i.productId))];
    const products = await tx.product.findMany({
      where: { apotekId: ctx.apotek.id, id: { in: productIds }, deletedAt: null },
      include: { packagingUnits: true },
    });
    const prodMap = new Map(products.map((p) => [p.id, p]));

    const preparedItems = input.items.map((it) => {
      const prod = prodMap.get(it.productId);
      if (!prod) {
        throw new AppError(400, "INVALID_PRODUCT", "Produk komponen paket tidak ditemukan.");
      }
      const unit = prod.packagingUnits.find((u) => u.id === it.packagingUnitId);
      if (!unit) {
        throw new AppError(
          400,
          "INVALID_PACKAGING_UNIT",
          `Satuan untuk "${prod.name}" tidak valid.`,
        );
      }
      return {
        productId: prod.id,
        packagingUnitId: unit.id,
        qty: roundQty(D(it.qty)),
      };
    });

    const created = await tx.productBundle.create({
      data: {
        apotekId: ctx.apotek.id,
        code: input.code,
        name: input.name,
        description: input.description ?? null,
        bundlePrice: roundMoney(D(input.bundlePrice)),
        startsAt: input.startsAt
          ? new Date(`${input.startsAt}T00:00:00+07:00`)
          : null,
        endsAt: input.endsAt
          ? new Date(`${input.endsAt}T23:59:59.999+07:00`)
          : null,
        quota: input.quota ?? null,
        isActive: input.isActive,
        items: { create: preparedItems },
      },
      select: { id: true },
    });
    return created.id;
  });

  const rows = await listProductBundles(ctx);
  return rows.find((r) => r.id === createdId)!;
}

export async function toggleProductBundle(
  ctx: ApotekContext,
  id: string,
  isActive: boolean,
): Promise<ProductBundleDto> {
  const existing = await prisma.productBundle.findFirst({
    where: { id, apotekId: ctx.apotek.id },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError(404, "BUNDLE_NOT_FOUND", "Paket bundling tidak ditemukan.");
  }

  await prisma.productBundle.update({
    where: { id },
    data: { isActive },
  });

  const rows = await listProductBundles(ctx);
  return rows.find((r) => r.id === id)!;
}
