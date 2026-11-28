import { PriceChannel, PriceSellType, Prisma } from "@prisma/client";
import { D, pricePerBaseUnit, pricePerPackage, roundMoney } from "@/lib/decimal";

export type TierCandidate = {
  id: string;
  packagingUnitId: string | null;
  channel: PriceChannel;
  value: Prisma.Decimal.Value;
  minQty: number | null;
  membershipCode: string | null;
};

export type UnitCandidate = {
  id: string;
  isDefault: boolean;
  dividend: Prisma.Decimal.Value;
  divisor: Prisma.Decimal.Value;
};

export type ResolvedSellPrice = {
  tierId: string | null;
  priceSellPerPackage: Prisma.Decimal;
  priceSellBase: Prisma.Decimal;
  isWholesaleTier: boolean;
};

/**
 * Menentukan harga jual satuan kemasan dan satuan dasar secara deterministik
 * dari daftar PriceSellTier di database berdasarkan qty dan membershipCode pelanggan.
 */
export function resolveSellTierPrice(params: {
  priceSellType: PriceSellType;
  manualPricePerPackage?: Prisma.Decimal.Value;
  unit: UnitCandidate;
  allUnits: UnitCandidate[];
  tiers: TierCandidate[];
  qty: Prisma.Decimal.Value;
  membershipCode?: string | null;
  channel?: PriceChannel;
}): ResolvedSellPrice {
  const channel = params.channel ?? PriceChannel.OFFLINE;
  const qtyDec = D(params.qty);
  const member = params.membershipCode?.trim().toUpperCase() || "";

  if (
    params.priceSellType === PriceSellType.MANUAL &&
    params.manualPricePerPackage !== undefined
  ) {
    const manualPkg = roundMoney(D(params.manualPricePerPackage));
    return {
      tierId: null,
      priceSellPerPackage: manualPkg,
      priceSellBase: roundMoney(pricePerBaseUnit(manualPkg, params.unit)),
      isWholesaleTier: false,
    };
  }

  const eligibleByChannel = params.tiers.filter((t) => {
    if (t.channel !== channel) return false;
    const tierMember = t.membershipCode?.trim().toUpperCase() || "";
    return tierMember === "" || (member !== "" && tierMember === member);
  });

  const pickBestTier = (
    candidates: TierCandidate[],
    targetQty: Prisma.Decimal,
  ): TierCandidate | null => {
    const matching = candidates.filter(
      (t) => t.minQty === null || targetQty.gte(t.minQty),
    );
    if (matching.length === 0) return null;

    matching.sort((a, b) => {
      const aMin = a.minQty ?? 0;
      const bMin = b.minQty ?? 0;
      if (bMin !== aMin) return bMin - aMin;
      const aMem = a.membershipCode ? 1 : 0;
      const bMem = b.membershipCode ? 1 : 0;
      if (bMem !== aMem) return bMem - aMem;
      return D(a.value).cmp(D(b.value));
    });
    return matching[0];
  };

  // 1. Cari tier khusus kemasan yang dipilih
  const unitTiers = eligibleByChannel.filter(
    (t) => t.packagingUnitId === params.unit.id,
  );
  const bestUnitTier = pickBestTier(unitTiers, qtyDec);

  if (bestUnitTier) {
    const pkgPrice = roundMoney(D(bestUnitTier.value));
    return {
      tierId: bestUnitTier.id,
      priceSellPerPackage: pkgPrice,
      priceSellBase: roundMoney(pricePerBaseUnit(pkgPrice, params.unit)),
      isWholesaleTier: bestUnitTier.minQty !== null,
    };
  }

  // 2. Fallback ke tier satuan dasar (konversi otomatis via dividend/divisor)
  const baseUnit = params.allUnits.find((u) => u.isDefault) ?? params.unit;
  const baseQty = qtyDec.mul(D(params.unit.dividend)).div(D(params.unit.divisor));
  const baseTiers = eligibleByChannel.filter(
    (t) => t.packagingUnitId === baseUnit.id || t.packagingUnitId === null,
  );
  const bestBaseTier = pickBestTier(baseTiers, baseQty);

  if (bestBaseTier) {
    const basePrice = roundMoney(D(bestBaseTier.value));
    const pkgPrice = roundMoney(pricePerPackage(basePrice, params.unit));
    return {
      tierId: bestBaseTier.id,
      priceSellPerPackage: pkgPrice,
      priceSellBase: basePrice,
      isWholesaleTier: bestBaseTier.minQty !== null,
    };
  }

  return {
    tierId: null,
    priceSellPerPackage: D(0),
    priceSellBase: D(0),
    isWholesaleTier: false,
  };
}
