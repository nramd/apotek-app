"use client";

import { Lock, Plus, Trash2 } from "lucide-react";
import {
  type Control,
  type FieldErrors,
  type UseFormGetValues,
  type UseFormRegister,
  type UseFormSetValue,
  useFieldArray,
  useWatch,
} from "react-hook-form";
import type { HppInputMode } from "@/components/products/hpp-conversion-section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form-controls";
import { DecimalInput } from "@/components/ui/money-input";
import {
  formatUnitRatioPlain,
  toUnitCodeSlug,
} from "@/lib/pharmacy-semantics";
import type { ProductFormValues } from "@/lib/validation/product";

export function PackagingUnitsField({
  control,
  register,
  getValues,
  setValue,
  errors,
  hasStockLots,
  lockedUnitIds,
  unitCatalogs = [],
  hppMode,
  activeBuyUnitCode,
  onConversionChange,
}: {
  control: Control<ProductFormValues>;
  register: UseFormRegister<ProductFormValues>;
  getValues: UseFormGetValues<ProductFormValues>;
  setValue: UseFormSetValue<ProductFormValues>;
  errors: FieldErrors<ProductFormValues>;
  hasStockLots: boolean;
  lockedUnitIds: Set<string>;
  unitCatalogs?: { id: string; code: string; label: string }[];
  hppMode: HppInputMode;
  activeBuyUnitCode: string;
  onConversionChange: (unitCode: string, nextConversion: string) => void;
}) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: "packagingUnits",
  });

  const units = useWatch({ control, name: "packagingUnits" }) ?? [];
  const defaultUnit = units.find((u) => u.isDefault) ?? units[0];
  const defaultLabel = defaultUnit?.label?.trim() || "Satuan Terkecil";

  const packagingErr = errors.packagingUnits as
    | { message?: string; root?: { message?: string } }
    | undefined;
  const rootError = !Array.isArray(errors.packagingUnits)
    ? (packagingErr?.message ?? packagingErr?.root?.message)
    : packagingErr?.root?.message;

  function makeUniqueCode(label: string, selfIndex: number): string {
    const base = toUnitCodeSlug(label);
    const used = new Set(
      units
        .filter((_, idx) => idx !== selfIndex)
        .map((u) => u.code.toLowerCase()),
    );
    if (!used.has(base.toLowerCase())) return base;
    let suffix = 2;
    while (used.has(`${base}_${suffix}`.toLowerCase())) {
      suffix += 1;
    }
    return `${base}_${suffix}`;
  }

  function replaceTierUnitCode(oldCode: string, newCode: string) {
    if (oldCode.toLowerCase() === newCode.toLowerCase()) return;
    const tiers = getValues("priceSellTiers") ?? [];
    let changed = false;
    const nextTiers = tiers.map((t) => {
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

  function handleRemoveExtraUnit(index: number) {
    const removedCode = units[index]?.code;
    remove(index);
    if (!removedCode) return;
    const tiers = getValues("priceSellTiers") ?? [];
    const remaining = tiers.filter(
      (t) => t.unitCode.toLowerCase() !== removedCode.toLowerCase(),
    );
    if (remaining.length > 0 && remaining.length !== tiers.length) {
      setValue("priceSellTiers", remaining, { shouldValidate: true });
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Daftar Satuan &amp; Isi per Satuan Jual Terkecil
          </h3>
          <p className="text-xs text-muted-foreground">
            Semua konversi mengacu langsung ke <strong>{defaultLabel}</strong> (patokan 1). Perubahan angka di sini langsung menyinkronkan HPP di Seksi 3.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() =>
            append({
              code: makeUniqueCode(`satuan_${fields.length + 1}`, fields.length),
              label: "",
              isDefault: false,
              isBpomReportingUnit: false,
              dividend: "10",
              divisor: "1",
            })
          }
        >
          <Plus className="h-3.5 w-3.5" />
          Tambah Satuan Tambahan
        </Button>
      </div>

      {rootError && (
        <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {rootError}
        </p>
      )}

      {unitCatalogs.length > 0 && (
        <datalist id="unit-catalog-options">
          {unitCatalogs.map((u) => (
            <option key={u.id} value={u.label} />
          ))}
        </datalist>
      )}

      <div className="overflow-x-auto rounded-md border border-border">
        <table className="min-w-full divide-y divide-border text-xs">
          <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Peran</th>
              <th className="px-3 py-2">Nama Satuan</th>
              <th className="px-3 py-2">Isi / Konversi</th>
              <th className="px-3 py-2 text-right">Hapus</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-surface">
            {fields.map((field, index) => {
              const current = units[index];
              const isDefault = Boolean(current?.isDefault);
              const isActiveBuy =
                hppMode === "CONVERTED" &&
                !isDefault &&
                Boolean(
                  current?.code &&
                    current.code.toLowerCase() === activeBuyUnitCode.toLowerCase(),
                );
              const isLocked =
                Boolean(current?.id && lockedUnitIds.has(current.id)) ||
                Boolean(isDefault && hasStockLots);
              const rowErr = Array.isArray(errors.packagingUnits)
                ? errors.packagingUnits[index]
                : undefined;

              const ratioValue = current
                ? formatUnitRatioPlain(current.dividend, current.divisor)
                : "1";

              return (
                <tr key={field.id} className="align-middle">
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {isDefault ? (
                      <span className="inline-flex rounded-full border border-primary-border bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                        Satuan Jual Terkecil
                      </span>
                    ) : isActiveBuy ? (
                      <span className="inline-flex rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                        Satuan Beli
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 text-[11px] font-medium text-foreground-secondary">
                        Satuan Tambahan
                      </span>
                    )}
                  </td>

                  <td className="min-w-[180px] px-3 py-2.5">
                    {isDefault || isActiveBuy ? (
                      <div>
                        <div className="font-semibold text-foreground">
                          {current?.label || "-"}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          Diatur melalui Seksi 3
                        </div>
                      </div>
                    ) : (
                      <div>
                        <Input
                          list="unit-catalog-options"
                          placeholder="Mis. Dus / Karton"
                          disabled={isLocked}
                          {...register(`packagingUnits.${index}.label`, {
                            onChange: (e) => {
                              if (!current?.id) {
                                const oldCode = current?.code ?? "";
                                const nextCode = makeUniqueCode(
                                  e.target.value,
                                  index,
                                );
                                setValue(
                                  `packagingUnits.${index}.code`,
                                  nextCode,
                                  { shouldValidate: true },
                                );
                                if (oldCode) {
                                  replaceTierUnitCode(oldCode, nextCode);
                                }
                              }
                            },
                          })}
                        />
                        {rowErr?.label?.message && (
                          <p className="mt-1 text-[11px] text-rose-600">
                            {rowErr.label.message}
                          </p>
                        )}
                        {rowErr?.code?.message && (
                          <p className="mt-1 text-[11px] text-rose-600">
                            {rowErr.code.message}
                          </p>
                        )}
                      </div>
                    )}
                  </td>

                  <td className="min-w-[280px] px-3 py-2.5">
                    {isDefault ? (
                      <span className="font-medium text-primary">
                        1 {current?.label || "Satuan"} (Patokan Dasar)
                      </span>
                    ) : (
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="whitespace-nowrap font-medium text-foreground-secondary">
                            1 {current?.label?.trim() || "Satuan"} =
                          </span>
                          <div className="w-28">
                            <DecimalInput
                              aria-label={`Konversi ${current?.label || "satuan"} ke ${defaultLabel}`}
                              dp={4}
                              value={ratioValue}
                              disabled={isLocked}
                              onChange={(nextVal) => {
                                setValue(
                                  `packagingUnits.${index}.dividend`,
                                  nextVal || "0",
                                  { shouldDirty: true, shouldValidate: true },
                                );
                                setValue(
                                  `packagingUnits.${index}.divisor`,
                                  "1",
                                  { shouldDirty: true, shouldValidate: true },
                                );
                                if (current?.code) {
                                  onConversionChange(current.code, nextVal);
                                }
                              }}
                            />
                          </div>
                          <span className="whitespace-nowrap font-medium text-foreground">
                            {defaultLabel}
                          </span>
                        </div>
                        {(rowErr?.dividend?.message || rowErr?.divisor?.message) && (
                          <p className="text-[11px] text-rose-600">
                            {rowErr.dividend?.message ?? rowErr.divisor?.message}
                          </p>
                        )}
                      </div>
                    )}
                  </td>

                  <td className="px-3 py-2.5 text-right">
                    {isLocked ? (
                      <span
                        title="Satuan terkunci karena sudah dipakai stok atau transaksi"
                        className="inline-flex h-8 w-8 items-center justify-center text-quiet"
                      >
                        <Lock className="h-3.5 w-3.5" />
                      </span>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={fields.length <= 1 || isDefault || isActiveBuy}
                        onClick={() => handleRemoveExtraUnit(index)}
                        title={
                          isDefault || isActiveBuy
                            ? "Diatur di Seksi 3 (beralih ke HPP Langsung untuk melepas satuan beli)"
                            : "Hapus satuan tambahan"
                        }
                        aria-label="Hapus satuan"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
