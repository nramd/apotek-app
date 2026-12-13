"use client";

import { ArrowRight, Calculator, Lock } from "lucide-react";
import { useMemo } from "react";
import {
  Controller,
  type Control,
  type FieldErrors,
  type UseFormGetValues,
  type UseFormSetValue,
  useWatch,
} from "react-hook-form";
import { Field, Select } from "@/components/ui/form-controls";
import { DecimalInput, MoneyInput } from "@/components/ui/money-input";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { D } from "@/lib/decimal";
import {
  computeBaseHppFromBuyPrice,
  computePackageHpp,
  formatUnitRatioPlain,
  sortUnitOptions,
  toUnitCodeSlug,
} from "@/lib/pharmacy-semantics";
import type { ProductFormValues } from "@/lib/validation/product";

export type HppInputMode = "DIRECT" | "CONVERTED";

const FALLBACK_UNIT_LABELS = [
  "Box",
  "Dus",
  "Karton",
  "Botol",
  "Tube",
  "Strip",
  "Tablet",
  "Kapsul",
  "Sachet",
  "Pcs",
  "Ampul",
  "Vial",
];

export function findLargestBuyUnitIndex(
  units: ProductFormValues["packagingUnits"],
): number {
  let bestIdx = -1;
  let bestRatio = D(1);
  units.forEach((u, idx) => {
    if (u.isDefault) return;
    try {
      const ratio = D(u.dividend || "0").div(D(u.divisor || "1"));
      if (ratio.gt(bestRatio)) {
        bestRatio = ratio;
        bestIdx = idx;
      }
    } catch {
      // Abaikan rasio tidak valid
    }
  });
  return bestIdx;
}

export function HppConversionSection({
  control,
  getValues,
  setValue,
  errors,
  unitCatalogs,
  hasStockLots,
  lockedUnitIds,
  hppMode,
  onHppModeChange,
  trackedBuyCode,
  onTrackedBuyCodeChange,
  buyPrice,
  onBuyPriceChange,
}: {
  control: Control<ProductFormValues>;
  getValues: UseFormGetValues<ProductFormValues>;
  setValue: UseFormSetValue<ProductFormValues>;
  errors: FieldErrors<ProductFormValues>;
  unitCatalogs: { id: string; code: string; label: string }[];
  hasStockLots: boolean;
  lockedUnitIds: Set<string>;
  hppMode: HppInputMode;
  onHppModeChange: (mode: HppInputMode) => void;
  trackedBuyCode: string;
  onTrackedBuyCodeChange: (code: string) => void;
  buyPrice: string;
  onBuyPriceChange: (price: string) => void;
}) {
  const watchedUnits = useWatch({ control, name: "packagingUnits" });
  const units = useMemo(() => watchedUnits ?? [], [watchedUnits]);
  const priceBuyRef = useWatch({ control, name: "priceBuyRef" }) ?? "0";

  const defaultUnitIdx = Math.max(
    0,
    units.findIndex((u) => u.isDefault),
  );
  const defaultUnit = units[defaultUnitIdx];
  const sellUnitLabel = defaultUnit?.label?.trim() || "Strip";

  const buyUnitIdx = (() => {
    const byCode = units.findIndex(
      (u) => !u.isDefault && u.code.toLowerCase() === trackedBuyCode.toLowerCase(),
    );
    if (byCode >= 0) return byCode;
    return findLargestBuyUnitIndex(units);
  })();
  const buyUnitObj = buyUnitIdx >= 0 ? units[buyUnitIdx] : undefined;
  const activeBuyLabel = buyUnitObj?.label?.trim() || "Box";

  // Sumber kebenaran tunggal: selalu baca konversi langsung dari packagingUnits
  const liveConversion = buyUnitObj
    ? formatUnitRatioPlain(buyUnitObj.dividend, buyUnitObj.divisor)
    : "10";

  const isSellUnitLocked =
    hasStockLots || Boolean(defaultUnit?.id && lockedUnitIds.has(defaultUnit.id));
  const isBuyUnitLocked = Boolean(
    buyUnitObj?.id && lockedUnitIds.has(buyUnitObj.id),
  );

  const { buyOptions, sellOptions } = useMemo(() => {
    const rawLabels = [
      ...unitCatalogs.map((u) => u.label),
      ...FALLBACK_UNIT_LABELS,
      ...units.map((u) => u.label),
    ];
    return {
      buyOptions: sortUnitOptions(rawLabels, "buy"),
      sellOptions: sortUnitOptions(rawLabels, "sell"),
    };
  }, [unitCatalogs, units]);

  function replaceTierUnitCode(oldCode: string, newCode: string) {
    if (oldCode.toLowerCase() === newCode.toLowerCase()) return;
    const currentTiers = getValues("priceSellTiers") ?? [];
    let changed = false;
    const nextTiers = currentTiers.map((t) => {
      if (t.unitCode.toLowerCase() === oldCode.toLowerCase()) {
        changed = true;
        return { ...t, unitCode: newCode };
      }
      return t;
    });
    if (changed) {
      setValue("priceSellTiers", nextTiers, { shouldValidate: true });
    }
  }

  function handleSwitchMode(nextMode: HppInputMode) {
    if (nextMode === hppMode) return;

    if (nextMode === "DIRECT") {
      if (isBuyUnitLocked) return;
      onHppModeChange("DIRECT");
      const currentUnits = getValues("packagingUnits") ?? [];
      // Hanya hapus otomatis satuan beli bawaan yang belum tersimpan dan hanya ada 2 satuan
      if (
        buyUnitIdx >= 0 &&
        !currentUnits[buyUnitIdx]?.id &&
        currentUnits.length === 2
      ) {
        const removedCode = currentUnits[buyUnitIdx]!.code;
        const remainingUnits = currentUnits.filter((_, idx) => idx !== buyUnitIdx);
        setValue("packagingUnits", remainingUnits, { shouldValidate: true });

        const currentTiers = getValues("priceSellTiers") ?? [];
        const filteredTiers = currentTiers.filter(
          (t) => t.unitCode.toLowerCase() !== removedCode.toLowerCase(),
        );
        if (filteredTiers.length > 0 && filteredTiers.length !== currentTiers.length) {
          setValue("priceSellTiers", filteredTiers, { shouldValidate: true });
        }
      }
      return;
    }

    // Beralih ke CONVERTED
    onHppModeChange("CONVERTED");
    const currentUnits = [...(getValues("packagingUnits") ?? [])];
    const existingIdx = findLargestBuyUnitIndex(currentUnits);

    if (existingIdx >= 0) {
      const existingBuy = currentUnits[existingIdx]!;
      onTrackedBuyCodeChange(existingBuy.code);
      const ratioStr = formatUnitRatioPlain(
        existingBuy.dividend,
        existingBuy.divisor,
      );
      if (D(priceBuyRef || "0").gt(0)) {
        onBuyPriceChange(
          computePackageHpp(priceBuyRef, {
            dividend: ratioStr,
            divisor: "1",
          }),
        );
      }
      return;
    }

    const targetBuyLabel =
      buyOptions.find((opt) => opt.toLowerCase() !== sellUnitLabel.toLowerCase()) ??
      "Box";
    const targetBuyCode = toUnitCodeSlug(targetBuyLabel);
    const defaultConv = "10";

    currentUnits.push({
      code: targetBuyCode,
      label: targetBuyLabel,
      isDefault: false,
      isBpomReportingUnit: false,
      dividend: defaultConv,
      divisor: "1",
    });
    setValue("packagingUnits", currentUnits, { shouldValidate: true });
    onTrackedBuyCodeChange(targetBuyCode);

    if (D(priceBuyRef || "0").gt(0)) {
      onBuyPriceChange(
        computePackageHpp(priceBuyRef, {
          dividend: defaultConv,
          divisor: "1",
        }),
      );
    }
  }

  function handleChangeSellUnit(nextLabel: string) {
    if (isSellUnitLocked) return;
    const currentUnits = [...(getValues("packagingUnits") ?? [])];
    const currentDef = currentUnits[defaultUnitIdx];
    if (!currentDef) return;

    const oldSellLabel = currentDef.label || "Strip";
    const oldSellCode = currentDef.code;
    const newSellCode = currentDef.id ? currentDef.code : toUnitCodeSlug(nextLabel);

    // Jika satuan jual baru sama dengan salah satu satuan non-dasar (termasuk satuan beli), tukar atau rapikan
    const conflictingIdx = currentUnits.findIndex(
      (u, idx) =>
        idx !== defaultUnitIdx &&
        u.label.trim().toLowerCase() === nextLabel.toLowerCase(),
    );

    if (conflictingIdx >= 0 && !currentUnits[conflictingIdx]?.id) {
      const swapLabel =
        oldSellLabel.toLowerCase() !== nextLabel.toLowerCase()
          ? oldSellLabel
          : (buyOptions.find(
              (o) => o.toLowerCase() !== nextLabel.toLowerCase(),
            ) ?? "Box");
      const oldOtherCode = currentUnits[conflictingIdx]!.code;
      const swapCode = toUnitCodeSlug(swapLabel);

      currentUnits[conflictingIdx] = {
        ...currentUnits[conflictingIdx]!,
        label: swapLabel,
        code: swapCode,
      };
      if (oldOtherCode.toLowerCase() === trackedBuyCode.toLowerCase()) {
        onTrackedBuyCodeChange(swapCode);
      }

      currentUnits[defaultUnitIdx] = {
        ...currentDef,
        label: nextLabel,
        code: newSellCode,
      };
      setValue("packagingUnits", currentUnits, { shouldValidate: true });

      const currentTiers = getValues("priceSellTiers") ?? [];
      const swappedTiers = currentTiers.map((t) => {
        const lower = t.unitCode.toLowerCase();
        if (lower === oldSellCode.toLowerCase()) return { ...t, unitCode: newSellCode };
        if (lower === oldOtherCode.toLowerCase()) return { ...t, unitCode: swapCode };
        return t;
      });
      setValue("priceSellTiers", swappedTiers, { shouldValidate: true });
      return;
    }

    currentUnits[defaultUnitIdx] = {
      ...currentDef,
      label: nextLabel,
      code: newSellCode,
    };
    setValue("packagingUnits", currentUnits, { shouldValidate: true });
    replaceTierUnitCode(oldSellCode, newSellCode);
  }

  function handleChangeBuyUnit(nextLabel: string) {
    if (isBuyUnitLocked) return;
    if (nextLabel.toLowerCase() === sellUnitLabel.toLowerCase()) return;

    const currentUnits = [...(getValues("packagingUnits") ?? [])];
    // Cek jika satuan yang dipilih sudah ada di daftar Seksi 4 (misal Dus) -> tautkan langsung tanpa duplikasi
    const alreadyIdx = currentUnits.findIndex(
      (u, idx) =>
        idx !== defaultUnitIdx &&
        u.label.trim().toLowerCase() === nextLabel.toLowerCase(),
    );
    if (alreadyIdx >= 0) {
      const existing = currentUnits[alreadyIdx]!;
      onTrackedBuyCodeChange(existing.code);
      const ratioStr = formatUnitRatioPlain(existing.dividend, existing.divisor);
      const nextBaseHpp = computeBaseHppFromBuyPrice(buyPrice, ratioStr);
      setValue("priceBuyRef", nextBaseHpp, {
        shouldDirty: true,
        shouldValidate: true,
      });
      return;
    }

    const newCode = toUnitCodeSlug(nextLabel);
    if (buyUnitIdx >= 0 && currentUnits[buyUnitIdx]) {
      const oldCode = currentUnits[buyUnitIdx]!.code;
      const finalCode = currentUnits[buyUnitIdx]!.id ? oldCode : newCode;
      onTrackedBuyCodeChange(finalCode);
      currentUnits[buyUnitIdx] = {
        ...currentUnits[buyUnitIdx]!,
        label: nextLabel,
        code: finalCode,
      };
      setValue("packagingUnits", currentUnits, { shouldValidate: true });
      replaceTierUnitCode(oldCode, finalCode);
    } else {
      onTrackedBuyCodeChange(newCode);
      currentUnits.push({
        code: newCode,
        label: nextLabel,
        isDefault: false,
        isBpomReportingUnit: false,
        dividend: "10",
        divisor: "1",
      });
      setValue("packagingUnits", currentUnits, { shouldValidate: true });
    }
  }

  function handleChangeConversion(nextConv: string) {
    if (!isBuyUnitLocked && buyUnitIdx >= 0) {
      setValue(`packagingUnits.${buyUnitIdx}.dividend`, nextConv || "0", {
        shouldDirty: true,
        shouldValidate: true,
      });
      setValue(`packagingUnits.${buyUnitIdx}.divisor`, "1", {
        shouldDirty: true,
        shouldValidate: true,
      });
    }

    try {
      if (D(nextConv || "0").gt(0)) {
        const nextBaseHpp = computeBaseHppFromBuyPrice(buyPrice, nextConv);
        setValue("priceBuyRef", nextBaseHpp, {
          shouldDirty: true,
          shouldValidate: true,
        });
      }
    } catch {
      // Abaikan input sementara yang belum valid
    }
  }

  function handleChangeBuyPrice(nextBuyPrice: string) {
    onBuyPriceChange(nextBuyPrice);
    const nextBaseHpp = computeBaseHppFromBuyPrice(nextBuyPrice, liveConversion);
    setValue("priceBuyRef", nextBaseHpp, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }

  const effectiveConvValid = (() => {
    try {
      return D(liveConversion || "0").gt(0);
    } catch {
      return false;
    }
  })();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-border bg-surface-subtle p-1">
          <button
            type="button"
            onClick={() => handleSwitchMode("CONVERTED")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              hppMode === "CONVERTED"
                ? "bg-primary text-primary-foreground shadow-2xs"
                : "text-foreground-secondary hover:text-foreground"
            }`}
          >
            Dari Satuan Beli Distributor (Konversi)
          </button>
          <button
            type="button"
            disabled={isBuyUnitLocked}
            onClick={() => handleSwitchMode("DIRECT")}
            title={
              isBuyUnitLocked
                ? "Tidak dapat beralih karena satuan beli sudah terkunci transaksi"
                : "Untuk produk tanpa konversi (satuan beli sama dengan satuan jual)"
            }
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              hppMode === "DIRECT"
                ? "bg-primary text-primary-foreground shadow-2xs"
                : "text-foreground-secondary hover:text-foreground"
            }`}
          >
            HPP Langsung (Satuan Beli = Satuan Jual)
          </button>
        </div>

        {(isSellUnitLocked || isBuyUnitLocked) && (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800">
            <Lock className="h-3 w-3" />
            Satuan terkunci (produk sudah punya stok/transaksi); nominal HPP tetap bisa diubah.
          </span>
        )}
      </div>

      {hppMode === "DIRECT" ? (
        <div className="grid gap-3 rounded-xl border border-border bg-surface-subtle/60 p-3.5 sm:grid-cols-2">
          <Field label="Satuan Jual (Dasar)">
            <Select
              value={sellUnitLabel}
              disabled={isSellUnitLocked}
              onChange={(e) => handleChangeSellUnit(e.target.value)}
            >
              {sellOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label={`Nominal HPP (per ${sellUnitLabel})`}
            error={errors.priceBuyRef?.message}
          >
            <Controller
              control={control}
              name="priceBuyRef"
              render={({ field }) => (
                <MoneyInput value={field.value ?? "0"} onChange={field.onChange} />
              )}
            />
          </Field>
        </div>
      ) : (
        <div className="space-y-3 rounded-xl border border-border bg-surface-subtle/60 p-3.5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Satuan Beli (Distributor)">
              <Select
                value={activeBuyLabel}
                disabled={isBuyUnitLocked}
                onChange={(e) => handleChangeBuyUnit(e.target.value)}
              >
                {buyOptions.map((opt) => (
                  <option
                    key={opt}
                    value={opt}
                    disabled={opt.toLowerCase() === sellUnitLabel.toLowerCase()}
                  >
                    {opt}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              label={`Nominal HPP per ${activeBuyLabel}`}
              error={errors.priceBuyRef?.message}
            >
              <MoneyInput
                aria-label={`Nominal HPP per ${activeBuyLabel}`}
                value={buyPrice}
                onChange={handleChangeBuyPrice}
              />
            </Field>

            <Field label="Satuan Jual Terkecil (Dasar = 1)">
              <Select
                value={sellUnitLabel}
                disabled={isSellUnitLocked}
                onChange={(e) => handleChangeSellUnit(e.target.value)}
              >
                {sellOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              label={`Isi per 1 ${activeBuyLabel} (${sellUnitLabel})`}
              error={!effectiveConvValid ? "Konversi harus lebih dari 0" : undefined}
            >
              <DecimalInput
                aria-label="Angka konversi satuan"
                dp={4}
                value={liveConversion}
                disabled={isBuyUnitLocked}
                onChange={handleChangeConversion}
              />
            </Field>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary-border/60 bg-primary-soft/60 px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-foreground-secondary">
              <Calculator className="h-4 w-4 text-primary" />
              <span>
                Konversi:{" "}
                <strong className="text-foreground">
                  1 {activeBuyLabel} ={" "}
                  {effectiveConvValid
                    ? formatIndonesianNumber(liveConversion, 4)
                    : "-"}{" "}
                  {sellUnitLabel}
                </strong>
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
              <span>
                {formatRupiah(buyPrice || "0")} ÷{" "}
                {effectiveConvValid
                  ? formatIndonesianNumber(liveConversion, 4)
                  : "-"}
              </span>
            </div>

            <div className="text-right tabular-nums">
              <span className="text-muted-foreground">
                HPP per {sellUnitLabel}:{" "}
              </span>
              <span className="text-sm font-bold text-primary">
                {formatRupiah(priceBuyRef || "0")}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
