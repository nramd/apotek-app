"use client";

import { Lock, Plus, Trash2 } from "lucide-react";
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
import { Input } from "@/components/ui/form-controls";
import { DecimalInput } from "@/components/ui/money-input";
import { formatIndonesianNumber } from "@/lib/currency";
import { D } from "@/lib/decimal";
import type { ProductFormValues } from "@/lib/validation/product";

function toUnitCodeSlug(label: string): string {
  const slug = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `key_${slug || "unit"}`;
}

export function PackagingUnitsField({
  control,
  register,
  setValue,
  errors,
  hasStockLots,
  lockedUnitIds,
  unitCatalogs = [],
}: {
  control: Control<ProductFormValues>;
  register: UseFormRegister<ProductFormValues>;
  setValue: UseFormSetValue<ProductFormValues>;
  errors: FieldErrors<ProductFormValues>;
  hasStockLots: boolean;
  lockedUnitIds: Set<string>;
  unitCatalogs?: { id: string; code: string; label: string }[];
}) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: "packagingUnits",
  });

  const units = useWatch({ control, name: "packagingUnits" }) ?? [];
  const defaultUnit = units.find((u) => u.isDefault) ?? units[0];
  const defaultLabel = defaultUnit?.label?.trim() || "Satuan Dasar";

  function selectDefault(targetIndex: number) {
    units.forEach((_, idx) => {
      const isTarget = idx === targetIndex;
      setValue(`packagingUnits.${idx}.isDefault`, isTarget, {
        shouldValidate: true,
      });
      if (isTarget) {
        setValue(`packagingUnits.${idx}.dividend`, "1", {
          shouldValidate: true,
        });
        setValue(`packagingUnits.${idx}.divisor`, "1", {
          shouldValidate: true,
        });
      }
    });
  }

  function toggleBpom(targetIndex: number, checked: boolean) {
    units.forEach((_, idx) => {
      setValue(
        `packagingUnits.${idx}.isBpomReportingUnit`,
        idx === targetIndex ? checked : false,
        { shouldValidate: true },
      );
    });
  }

  const rootError =
    errors.packagingUnits && !Array.isArray(errors.packagingUnits)
      ? errors.packagingUnits.message
      : undefined;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Multi-Satuan & Rasio Konversi
          </h3>
          <p className="text-xs text-muted-foreground">
            Tentukan satuan dasar (1:1) dan satuan lebih besar/kecil dengan rasio eksak dividend / divisor.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() =>
            append({
              code: `key_unit_${fields.length + 1}`,
              label: "",
              isDefault: false,
              isBpomReportingUnit: false,
              dividend: "1",
              divisor: "1",
            })
          }
        >
          <Plus className="h-3.5 w-3.5" />
          Tambah Satuan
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
              <th className="px-2.5 py-2 text-center">Dasar</th>
              <th className="px-2.5 py-2">Nama Satuan</th>
              <th className="px-2.5 py-2">Kode</th>
              <th className="px-2.5 py-2 text-right">Dividend</th>
              <th className="px-2.5 py-2 text-right">Divisor</th>
              <th className="px-2.5 py-2">Konversi</th>
              <th className="px-2.5 py-2 text-center">BPOM</th>
              <th className="px-2.5 py-2 text-right">Hapus</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-surface">
            {fields.map((field, index) => {
              const current = units[index];
              const isLocked =
                Boolean(current?.id && lockedUnitIds.has(current.id)) ||
                Boolean(current?.isDefault && hasStockLots);
              const rowErr = Array.isArray(errors.packagingUnits)
                ? errors.packagingUnits[index]
                : undefined;

              let preview = "-";
              try {
                if (current?.dividend && current?.divisor && D(current.divisor).gt(0)) {
                  const ratio = D(current.dividend).div(D(current.divisor));
                  preview = `1 ${current.label || "Unit"} = ${formatIndonesianNumber(ratio.toFixed(6), 4)} ${defaultLabel}`;
                }
              } catch {
                preview = "-";
              }

              return (
                <tr key={field.id} className="align-top">
                  <td className="px-2.5 py-2 text-center">
                    <input
                      type="radio"
                      name="defaultPackagingUnit"
                      checked={Boolean(current?.isDefault)}
                      disabled={hasStockLots}
                      onChange={() => selectDefault(index)}
                      title={
                        hasStockLots
                          ? "Satuan dasar terkunci karena produk sudah punya lot stok"
                          : "Jadikan satuan dasar (1:1)"
                      }
                      className="mt-2 h-4 w-4 cursor-pointer text-primary disabled:cursor-not-allowed"
                    />
                  </td>

                  <td className="min-w-[130px] px-2.5 py-2">
                    <Input
                      list="unit-catalog-options"
                      placeholder="Mis. Strip / Box"
                      {...register(`packagingUnits.${index}.label`, {
                        onChange: (e) => {
                          if (!current?.id) {
                            setValue(
                              `packagingUnits.${index}.code`,
                              toUnitCodeSlug(e.target.value),
                            );
                          }
                        },
                      })}
                    />
                    {rowErr?.label?.message && (
                      <p className="mt-1 text-[11px] text-rose-600">
                        {rowErr.label.message}
                      </p>
                    )}
                  </td>

                  <td className="min-w-[120px] px-2.5 py-2">
                    <Input
                      placeholder="key_strip"
                      className="font-mono text-xs"
                      disabled={isLocked}
                      {...register(`packagingUnits.${index}.code`)}
                    />
                    {rowErr?.code?.message && (
                      <p className="mt-1 text-[11px] text-rose-600">
                        {rowErr.code.message}
                      </p>
                    )}
                  </td>

                  <td className="w-28 px-2.5 py-2">
                    <Controller
                      control={control}
                      name={`packagingUnits.${index}.dividend`}
                      render={({ field: f }) => (
                        <DecimalInput
                          dp={6}
                          value={f.value ?? "1"}
                          disabled={Boolean(current?.isDefault) || isLocked}
                          onChange={f.onChange}
                        />
                      )}
                    />
                    {rowErr?.dividend?.message && (
                      <p className="mt-1 text-[11px] text-rose-600">
                        {rowErr.dividend.message}
                      </p>
                    )}
                  </td>

                  <td className="w-28 px-2.5 py-2">
                    <Controller
                      control={control}
                      name={`packagingUnits.${index}.divisor`}
                      render={({ field: f }) => (
                        <DecimalInput
                          dp={6}
                          value={f.value ?? "1"}
                          disabled={Boolean(current?.isDefault) || isLocked}
                          onChange={f.onChange}
                        />
                      )}
                    />
                    {rowErr?.divisor?.message && (
                      <p className="mt-1 text-[11px] text-rose-600">
                        {rowErr.divisor.message}
                      </p>
                    )}
                  </td>

                  <td className="min-w-[160px] px-2.5 py-3 text-[11px] tabular-nums text-muted-foreground">
                    {current?.isDefault ? (
                      <span className="font-semibold text-primary">
                        Satuan Dasar (1 : 1)
                      </span>
                    ) : (
                      preview
                    )}
                  </td>

                  <td className="px-2.5 py-2 text-center">
                    <input
                      type="checkbox"
                      checked={Boolean(current?.isBpomReportingUnit)}
                      onChange={(e) => toggleBpom(index, e.target.checked)}
                      aria-label="Satuan pelaporan BPOM"
                      className="mt-2 h-4 w-4 cursor-pointer rounded text-primary"
                    />
                  </td>

                  <td className="px-2.5 py-2 text-right">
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
                        disabled={fields.length <= 1 || Boolean(current?.isDefault)}
                        onClick={() => remove(index)}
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
