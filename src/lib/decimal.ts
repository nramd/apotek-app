import { Prisma } from "@prisma/client";

export type Dec = Prisma.Decimal;
export type UnitRatio = {
  dividend: Prisma.Decimal.Value;
  divisor: Prisma.Decimal.Value;
};

/**
 * Konversi nilai menjadi Prisma.Decimal eksak tanpa float intermediate.
 */
export function D(value: Prisma.Decimal.Value): Dec {
  return value instanceof Prisma.Decimal ? value : new Prisma.Decimal(value);
}

/** Pembulatan nominal uang sesuai @db.Decimal(18, 2). */
export function roundMoney(d: Dec): Dec {
  return d.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

/** Pembulatan kuantitas/HPP/pajak baris sesuai @db.Decimal(18, 4). */
export function roundQty(d: Dec): Dec {
  return d.toDecimalPlaces(4, Prisma.Decimal.ROUND_HALF_UP);
}

/** Pembulatan rasio konversi/pajak per unit sesuai @db.Decimal(18, 6). */
export function roundRatio(d: Dec): Dec {
  return d.toDecimalPlaces(6, Prisma.Decimal.ROUND_HALF_UP);
}

/**
 * Mengonversi kuantitas kemasan jual/beli menjadi kuantitas satuan dasar:
 * baseQty = qty * (dividend / divisor)
 */
export function toBaseQty(qty: Prisma.Decimal.Value, unit: UnitRatio): Dec {
  return D(qty).mul(D(unit.dividend)).div(D(unit.divisor));
}

/**
 * Mengonversi kuantitas satuan dasar menjadi kuantitas kemasan target:
 * packageQty = baseQty * (divisor / dividend)
 */
export function fromBaseQty(baseQty: Prisma.Decimal.Value, unit: UnitRatio): Dec {
  return D(baseQty).mul(D(unit.divisor)).div(D(unit.dividend));
}

/**
 * Menghitung harga per satuan dasar dari harga per kemasan:
 * pricePerBase = pricePerPackage * (divisor / dividend)
 */
export function pricePerBaseUnit(
  pricePerPackageValue: Prisma.Decimal.Value,
  unit: UnitRatio,
): Dec {
  return D(pricePerPackageValue).mul(D(unit.divisor)).div(D(unit.dividend));
}

/**
 * Menghitung harga per kemasan dari harga per satuan dasar:
 * pricePerPackage = pricePerBase * (dividend / divisor)
 */
export function pricePerPackage(
  pricePerBaseValue: Prisma.Decimal.Value,
  unit: UnitRatio,
): Dec {
  return D(pricePerBaseValue).mul(D(unit.dividend)).div(D(unit.divisor));
}

/**
 * Menghitung HPP per satuan dasar dari harga beli bersih per kemasan beli:
 * cogsValue = netUnitBuyPrice / (dividend / divisor)
 */
export function cogsPerBaseUnit(
  netUnitBuyPrice: Prisma.Decimal.Value,
  unit: UnitRatio,
): Dec {
  return pricePerBaseUnit(netUnitBuyPrice, unit);
}

/**
 * Menerapkan diskon persentase atau nominal tetap pada jumlah kotor.
 */
export function applyDiscount(
  amount: Prisma.Decimal.Value,
  discount: {
    type: "PERCENT" | "FIXED";
    percentage?: Prisma.Decimal.Value;
    value?: Prisma.Decimal.Value;
  },
): { discount: Dec; net: Dec } {
  const gross = D(amount);
  if (gross.lte(0)) {
    return { discount: D(0), net: D(0) };
  }

  const rawDiscount =
    discount.type === "PERCENT"
      ? gross.mul(D(discount.percentage ?? 0)).div(100)
      : D(discount.value ?? 0);

  const clamped = Prisma.Decimal.min(
    gross,
    Prisma.Decimal.max(D(0), roundMoney(rawDiscount)),
  );
  return {
    discount: clamped,
    net: roundMoney(gross.sub(clamped)),
  };
}

/**
 * Memecah subtotal inklusif pajak menjadi DPP dan nilai pajak (presisi 4 desimal).
 */
export function splitTaxIncluded(
  subtotal: Prisma.Decimal.Value,
  taxPct: Prisma.Decimal.Value,
): { dpp: Dec; tax: Dec } {
  const total = D(subtotal);
  const pct = D(taxPct);
  if (pct.lte(0)) {
    return { dpp: roundQty(total), tax: D(0) };
  }
  const factor = D(1).add(pct.div(100));
  const dpp = roundQty(total.div(factor));
  const tax = roundQty(total.sub(dpp));
  return { dpp, tax };
}

/**
 * Menghitung pajak dan total akhir untuk DPP eksklusif pajak.
 */
export function addTaxExcluded(
  dpp: Prisma.Decimal.Value,
  taxPct: Prisma.Decimal.Value,
): { tax: Dec; total: Dec } {
  const base = D(dpp);
  const pct = D(taxPct);
  if (pct.lte(0)) {
    return { tax: D(0), total: roundMoney(base) };
  }
  const tax = roundQty(base.mul(pct).div(100));
  const total = roundMoney(base.add(tax));
  return { tax, total };
}

/**
 * Menghitung unitTaxValue (per 1 unit beli, 6 dp), lineTaxValue (total baris, 4 dp), dan DPP (4 dp).
 */
export function purchaseLineTax(
  unitPrice: Prisma.Decimal.Value,
  qty: Prisma.Decimal.Value,
  taxPct: Prisma.Decimal.Value,
  taxType: "TAX_INCLUDED" | "TAX_EXCLUDED" | "NO_TAX",
): { unitTaxValue: Dec; lineTaxValue: Dec; dpp: Dec } {
  const price = D(unitPrice);
  const q = D(qty);
  const pct = D(taxPct);
  const gross = price.mul(q);

  if (taxType === "NO_TAX" || pct.lte(0)) {
    return {
      unitTaxValue: D(0),
      lineTaxValue: D(0),
      dpp: roundQty(gross),
    };
  }

  if (taxType === "TAX_INCLUDED") {
    const factor = D(1).add(pct.div(100));
    const unitTaxValue = roundRatio(price.sub(price.div(factor)));
    const { dpp, tax } = splitTaxIncluded(gross, pct);
    return {
      unitTaxValue,
      lineTaxValue: tax,
      dpp,
    };
  }

  const unitTaxValue = roundRatio(price.mul(pct).div(100));
  const dpp = roundQty(gross);
  const lineTaxValue = roundQty(dpp.mul(pct).div(100));
  return {
    unitTaxValue,
    lineTaxValue,
    dpp,
  };
}

export function isPositive(d: Prisma.Decimal.Value): boolean {
  return D(d).gt(0);
}

export function toDecString(
  d: Prisma.Decimal.Value | null | undefined,
  dp: number,
): string | null {
  if (d == null) return null;
  return D(d).toFixed(dp);
}
