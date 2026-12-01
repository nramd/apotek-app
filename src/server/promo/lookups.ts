import "server-only";
import { PriceChannel } from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { prisma } from "@/lib/prisma";
import { resolveSellTierPrice } from "@/lib/selling-pricing";

export type PromoProductLookupDto = {
  id: string;
  name: string;
  sku: string | null;
  units: {
    id: string;
    code: string;
    label: string;
    isDefault: boolean;
    regularUnitPrice: string;
  }[];
};

export async function listPromoProductLookups(
  ctx: ApotekContext,
): Promise<PromoProductLookupDto[]> {
  const products = await prisma.product.findMany({
    where: {
      apotekId: ctx.apotek.id,
      deletedAt: null,
    },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      sku: true,
      priceSellType: true,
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
      priceSellTiers: {
        where: { channel: PriceChannel.OFFLINE },
        select: {
          id: true,
          packagingUnitId: true,
          channel: true,
          value: true,
          minQty: true,
          membershipCode: true,
        },
      },
    },
  });

  return products.map((p) => {
    const mappedUnits = p.packagingUnits.map((u) => ({
      id: u.id,
      code: u.code,
      label: u.label,
      isDefault: u.isDefault,
      dividend: u.dividend.toString(),
      divisor: u.divisor.toString(),
    }));
    const mappedTiers = p.priceSellTiers.map((t) => ({
      id: t.id,
      packagingUnitId: t.packagingUnitId,
      channel: t.channel,
      value: t.value.toString(),
      minQty: t.minQty,
      membershipCode: t.membershipCode,
    }));

    return {
      id: p.id,
      name: p.name,
      sku: p.sku,
      units: mappedUnits.map((u) => {
        const resolved = resolveSellTierPrice({
          priceSellType: p.priceSellType,
          unit: u,
          allUnits: mappedUnits,
          tiers: mappedTiers,
          qty: "1",
        });
        return {
          id: u.id,
          code: u.code,
          label: u.label,
          isDefault: u.isDefault,
          regularUnitPrice: resolved.priceSellPerPackage.toFixed(2),
        };
      }),
    };
  });
}

export function getWibTodayAndNextMonth(): {
  todayWib: string;
  nextMonthWib: string;
} {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" });
  const todayWib = fmt.format(now);
  const next = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const nextMonthWib = fmt.format(next);
  return { todayWib, nextMonthWib };
}
