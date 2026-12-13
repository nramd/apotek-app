"use client";

import { PriceChannel } from "@prisma/client";
import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  Controller,
  type Control,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
  useFieldArray,
  useWatch,
} from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form-controls";
import { MoneyInput } from "@/components/ui/money-input";
import { formatRupiah } from "@/lib/currency";
import { D, pricePerBaseUnit } from "@/lib/decimal";
import {
  computeMarkupPercentExact,
  computePackageHpp,
  computeSellPriceFromMarkup,
  parseMarkupPercentInput,
} from "@/lib/pharmacy-semantics";
import {
  DRUG_CLASSIFICATIONS_STRICT_HET,
  type ProductFormValues,
} from "@/lib/validation/product";

function MarginPercentInput({
  packageHpp,
  sellPrice,
  onApplySellPrice,
  ariaLabel,
}: {
  packageHpp: string;
  sellPrice: string;
  onApplySellPrice: (nextSellPrice: string) => void;
  ariaLabel: string;
}) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState("");

  const hasHpp = D(packageHpp || "0").gt(0);
  const computedMargin = computeMarkupPercentExact(packageHpp, sellPrice);
  const displayMargin =
    computedMargin !== null ? computedMargin.replace(".", ",") : "";

  const isLoss =
    computedMargin !== null && D(computedMargin).lt(0);
  const isPositive =
    computedMargin !== null && D(computedMargin).gt(0);

  return (
    <div className="relative flex items-center">
      <input
        type="text"
        inputMode="decimal"
        aria-label={ariaLabel}
        disabled={!hasHpp}
        placeholder={hasHpp ? "0" : "Isi HPP"}
        value={focused ? draft : displayMargin}
        onFocus={() => {
          setFocused(true);
          setDraft(displayMargin);
        }}
        onBlur={() => {
          setFocused(false);
        }}
        onChange={(e) => {
          const nextRaw = e.target.value;
          setDraft(nextRaw);
          const parsedPct = parseMarkupPercentInput(nextRaw);
          if (parsedPct === null) return;
          const nextSell = computeSellPriceFromMarkup(packageHpp, parsedPct);
          if (nextSell !== null) {
            onApplySellPrice(nextSell);
          }
        }}
        className={`h-9.5 w-full rounded-[10px] border border-border-strong bg-surface py-1.5 pl-2.5 pr-6 text-right text-[13px] font-medium tabular-nums placeholder:text-quiet transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-muted disabled:text-quiet ${
          isLoss
            ? "text-rose-600"
            : isPositive
              ? "text-emerald-700"
              : "text-foreground"
        }`}
      />
      <span className="pointer-events-none absolute right-2.5 text-xs font-semibold text-muted-foreground">
        %
      </span>
    </div>
  );
}

export function PriceTiersField({
  control,
  register,
  setValue,
  errors,
}: {
  control: Control<ProductFormValues>;
  register: UseFormRegister<ProductFormValues>;
  setValue: UseFormSetValue<ProductFormValues>;
  errors: FieldErrors<ProductFormValues>;
}) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: "priceSellTiers",
  });

  const units = useWatch({ control, name: "packagingUnits" }) ?? [];
  const tiers = useWatch({ control, name: "priceSellTiers" }) ?? [];
  const priceHet = useWatch({ control, name: "priceHet" }) ?? "0";
  const priceBuyRef = useWatch({ control, name: "priceBuyRef" }) ?? "0";
  const drugClassification = useWatch({ control, name: "drugClassification" });

  const defaultUnit = units.find((u) => u.isDefault) ?? units[0];
  const defaultUnitCode = defaultUnit?.code ?? "key_strip";
  const defaultUnitLabel = defaultUnit?.label || "Satuan Dasar";

  const tiersErr = errors.priceSellTiers as
    | { message?: string; root?: { message?: string } }
    | undefined;
  const rootError = !Array.isArray(errors.priceSellTiers)
    ? (tiersErr?.message ?? tiersErr?.root?.message)
    : tiersErr?.root?.message;

  const isStrictHet =
    drugClassification &&
    DRUG_CLASSIFICATIONS_STRICT_HET.has(drugClassification);

  const regularIndices: number[] = [];
  const wholesaleIndices: number[] = [];
  fields.forEach((_, idx) => {
    const tier = tiers[idx];
    const isRegular =
      (tier?.minQty ?? null) === null && !(tier?.membershipCode ?? "").trim();
    if (isRegular) {
      regularIndices.push(idx);
    } else {
      wholesaleIndices.push(idx);
    }
  });

  const primaryBaseIndex = regularIndices.find((idx) => {
    const t = tiers[idx];
    return (
      t?.channel === PriceChannel.OFFLINE &&
      (t.unitCode ?? "").toLowerCase() === defaultUnitCode.toLowerCase()
    );
  });

  function addRegularTier() {
    const usedUnits = new Set(
      regularIndices.map((idx) => (tiers[idx]?.unitCode ?? "").toLowerCase()),
    );
    const unusedUnit = units.find((u) => !usedUnits.has(u.code.toLowerCase()));
    append({
      unitCode: unusedUnit?.code ?? defaultUnitCode,
      channel: PriceChannel.OFFLINE,
      value: "0",
      minQty: null,
      membershipCode: null,
      notes: null,
    });
  }

  function addWholesaleTier() {
    append({
      unitCode: defaultUnitCode,
      channel: PriceChannel.OFFLINE,
      value: "0",
      minQty: 10,
      membershipCode: null,
      notes: null,
    });
  }

  function renderTierRow(index: number, isWholesale: boolean) {
    const field = fields[index];
    if (!field) return null;

    const tier = tiers[index];
    const matchedUnit = units.find(
      (u) => u.code.toLowerCase() === (tier?.unitCode ?? "").toLowerCase(),
    );
    const rowErr = Array.isArray(errors.priceSellTiers)
      ? errors.priceSellTiers[index]
      : undefined;

    const packageHpp = computePackageHpp(priceBuyRef, matchedUnit);
    const hasHpp = D(packageHpp).gt(0);

    let perBaseStr: string | null = null;
    let exceedsHet = false;
    try {
      if (
        matchedUnit &&
        tier?.value !== undefined &&
        D(matchedUnit.dividend).gt(0) &&
        D(matchedUnit.divisor).gt(0)
      ) {
        const perBase = pricePerBaseUnit(tier.value || "0", matchedUnit);
        perBaseStr = formatRupiah(perBase.toFixed(2));
        if (D(priceHet || "0").gt(0) && perBase.gt(D(priceHet))) {
          exceedsHet = true;
        }
      }
    } catch {
      perBaseStr = null;
    }

    const disableDelete =
      fields.length <= 1 || (!isWholesale && index === primaryBaseIndex);

    return (
      <tr key={field.id} className="align-top">
        <td className="min-w-[115px] px-2.5 py-2">
          <Select {...register(`priceSellTiers.${index}.unitCode`)}>
            {units.map((u) => (
              <option key={u.code} value={u.code}>
                {u.label || u.code}
              </option>
            ))}
          </Select>
          {rowErr?.unitCode?.message && (
            <p className="mt-1 text-[11px] text-rose-600">
              {rowErr.unitCode.message}
            </p>
          )}
        </td>

        <td className="w-28 px-2.5 py-2">
          <Select {...register(`priceSellTiers.${index}.channel`)}>
            <option value={PriceChannel.OFFLINE}>OFFLINE</option>
            <option value={PriceChannel.ONLINE}>ONLINE</option>
          </Select>
        </td>

        {isWholesale && (
          <td className="w-24 px-2.5 py-2">
            <Controller
              control={control}
              name={`priceSellTiers.${index}.minQty`}
              render={({ field: f }) => (
                <Input
                  type="number"
                  min={2}
                  placeholder="10"
                  className="text-right tabular-nums"
                  value={f.value ?? ""}
                  onChange={(e) => {
                    const v = e.target.value.trim();
                    if (v === "") {
                      f.onChange(2);
                      return;
                    }
                    const parsed = parseInt(v, 10);
                    f.onChange(Number.isNaN(parsed) ? 2 : parsed);
                  }}
                />
              )}
            />
            {rowErr?.minQty?.message && (
              <p className="mt-1 text-[11px] text-rose-600">
                {rowErr.minQty.message}
              </p>
            )}
          </td>
        )}

        <td className="min-w-[110px] px-2.5 py-3 text-right tabular-nums text-muted-foreground">
          {hasHpp ? formatRupiah(packageHpp) : "-"}
        </td>

        <td className="w-28 px-2.5 py-2">
          <MarginPercentInput
            packageHpp={packageHpp}
            sellPrice={tier?.value ?? "0"}
            ariaLabel={`Margin % ${isWholesale ? "grosir" : "biasa"} baris ${index + 1}`}
            onApplySellPrice={(nextSell) =>
              setValue(`priceSellTiers.${index}.value`, nextSell, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          />
        </td>

        <td className="min-w-[140px] px-2.5 py-2">
          <Controller
            control={control}
            name={`priceSellTiers.${index}.value`}
            render={({ field: f }) => (
              <MoneyInput value={f.value ?? "0"} onChange={f.onChange} />
            )}
          />
          {rowErr?.value?.message && (
            <p className="mt-1 text-[11px] text-rose-600">
              {rowErr.value.message}
            </p>
          )}
        </td>

        <td className="min-w-[120px] px-2.5 py-3 text-right tabular-nums">
          <div className="font-medium text-foreground">{perBaseStr ?? "-"}</div>
          {exceedsHet && (
            <p
              className={`mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium ${
                isStrictHet ? "text-rose-600" : "text-amber-700"
              }`}
            >
              <AlertTriangle className="h-3 w-3" />
              {isStrictHet ? "Melebihi HET (diblokir)" : "Di atas HET"}
            </p>
          )}
        </td>

        <td className="min-w-[130px] px-2.5 py-2">
          <Input
            placeholder="Catatan opsional"
            {...register(`priceSellTiers.${index}.notes`)}
          />
        </td>

        <td className="px-2.5 py-2 text-right">
          <Button
            variant="ghost"
            size="sm"
            disabled={disableDelete}
            onClick={() => remove(index)}
            title={
              disableDelete
                ? "Harga dasar eceran utama tidak dapat dihapus"
                : "Hapus baris harga"
            }
            aria-label="Hapus tier harga"
          >
            <Trash2 className="h-3.5 w-3.5 text-rose-600" />
          </Button>
        </td>
      </tr>
    );
  }

  return (
    <div className="space-y-6">
      {rootError && (
        <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {rootError}
        </p>
      )}

      {/* Bagian A: Harga Jual Biasa */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              5A. Harga Jual Biasa (Eceran &amp; Per Kemasan)
            </h3>
            <p className="text-xs text-muted-foreground">
              Ketik <strong>Margin (%)</strong> untuk menghitung Harga Jual otomatis dari HPP, atau ketik <strong>Harga Jual</strong> untuk melihat marginnya.
            </p>
          </div>

          <Button variant="secondary" size="sm" onClick={addRegularTier}>
            <Plus className="h-3.5 w-3.5" />
            Tambah Harga Kemasan
          </Button>
        </div>

        <div className="overflow-x-auto rounded-md border border-border">
          <table className="min-w-full divide-y divide-border text-xs">
            <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-2.5 py-2">Satuan Jual</th>
                <th className="px-2.5 py-2">Kanal</th>
                <th className="px-2.5 py-2 text-right">HPP / Kemasan</th>
                <th className="px-2.5 py-2 text-right">Margin (%)</th>
                <th className="px-2.5 py-2 text-right">Harga Jual</th>
                <th className="px-2.5 py-2 text-right">
                  Setara / {defaultUnitLabel}
                </th>
                <th className="px-2.5 py-2">Catatan</th>
                <th className="px-2.5 py-2 text-right">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface">
              {regularIndices.map((idx) => renderTierRow(idx, false))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bagian B: Harga Grosir (Opsional) */}
      <div className="space-y-3 border-t border-border pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              5B. Harga Grosir / Beli Banyak (Opsional)
            </h3>
            <p className="text-xs text-muted-foreground">
              Isi hanya jika pembelian minimal qty tertentu mendapat harga lebih murah otomatis di kasir.
            </p>
          </div>

          <Button variant="secondary" size="sm" onClick={addWholesaleTier}>
            <Plus className="h-3.5 w-3.5" />
            Tambah Harga Grosir
          </Button>
        </div>

        {wholesaleIndices.length === 0 ? (
          <div className="rounded-md border border-dashed border-border bg-surface-subtle px-4 py-3 text-xs text-muted-foreground">
            Belum ada aturan harga grosir. Klik <strong>+ Tambah Harga Grosir</strong> bila apotek memberikan harga khusus untuk pembelian dalam jumlah banyak.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="min-w-full divide-y divide-border text-xs">
              <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-2.5 py-2">Satuan Jual</th>
                  <th className="px-2.5 py-2">Kanal</th>
                  <th className="px-2.5 py-2 text-right">Min. Beli</th>
                  <th className="px-2.5 py-2 text-right">HPP / Kemasan</th>
                  <th className="px-2.5 py-2 text-right">Margin (%)</th>
                  <th className="px-2.5 py-2 text-right">Harga Grosir</th>
                  <th className="px-2.5 py-2 text-right">
                    Setara / {defaultUnitLabel}
                  </th>
                  <th className="px-2.5 py-2">Catatan</th>
                  <th className="px-2.5 py-2 text-right">Hapus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface">
                {wholesaleIndices.map((idx) => renderTierRow(idx, true))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
