"use client";

import { PriceChannel } from "@prisma/client";
import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import {
  Controller,
  type Control,
  type FieldErrors,
  type UseFormRegister,
  useFieldArray,
  useWatch,
} from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form-controls";
import { MoneyInput } from "@/components/ui/money-input";
import { formatRupiah } from "@/lib/currency";
import { D, pricePerBaseUnit } from "@/lib/decimal";
import {
  DRUG_CLASSIFICATIONS_STRICT_HET,
  type ProductFormValues,
} from "@/lib/validation/product";

export function PriceTiersField({
  control,
  register,
  errors,
}: {
  control: Control<ProductFormValues>;
  register: UseFormRegister<ProductFormValues>;
  errors: FieldErrors<ProductFormValues>;
}) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: "priceSellTiers",
  });

  const units = useWatch({ control, name: "packagingUnits" }) ?? [];
  const tiers = useWatch({ control, name: "priceSellTiers" }) ?? [];
  const priceHet = useWatch({ control, name: "priceHet" }) ?? "0";
  const drugClassification = useWatch({ control, name: "drugClassification" });

  const defaultUnit = units.find((u) => u.isDefault) ?? units[0];
  const defaultUnitCode = defaultUnit?.code ?? "key_strip";
  const defaultUnitLabel = defaultUnit?.label || "Satuan Dasar";

  const rootError =
    errors.priceSellTiers && !Array.isArray(errors.priceSellTiers)
      ? errors.priceSellTiers.message
      : undefined;

  const isStrictHet =
    drugClassification &&
    DRUG_CLASSIFICATIONS_STRICT_HET.has(drugClassification);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Harga Jual Bertingkat (HET & Grosir)
          </h3>
          <p className="text-xs text-muted-foreground">
            Kosongkan Min. Qty untuk harga dasar. Isi Min. Qty (mis. 10) untuk harga grosir otomatis di kasir.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() =>
            append({
              unitCode: defaultUnitCode,
              channel: PriceChannel.OFFLINE,
              value: "0",
              minQty: null,
              membershipCode: null,
              notes: null,
            })
          }
        >
          <Plus className="h-3.5 w-3.5" />
          Tambah Tier Harga
        </Button>
      </div>

      {rootError && (
        <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {rootError}
        </p>
      )}

      <div className="overflow-x-auto rounded-md border border-border">
        <table className="min-w-full divide-y divide-border text-xs">
          <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-2.5 py-2">Satuan Jual</th>
              <th className="px-2.5 py-2">Kanal</th>
              <th className="px-2.5 py-2">Min. Qty</th>
              <th className="px-2.5 py-2 text-right">Harga / Kemasan</th>
              <th className="px-2.5 py-2 text-right">
                Setara / {defaultUnitLabel}
              </th>
              <th className="px-2.5 py-2">Catatan / Member</th>
              <th className="px-2.5 py-2 text-right">Hapus</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-surface">
            {fields.map((field, index) => {
              const tier = tiers[index];
              const matchedUnit = units.find(
                (u) => u.code.toLowerCase() === (tier?.unitCode ?? "").toLowerCase(),
              );
              const rowErr = Array.isArray(errors.priceSellTiers)
                ? errors.priceSellTiers[index]
                : undefined;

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

              return (
                <tr key={field.id} className="align-top">
                  <td className="min-w-[130px] px-2.5 py-2">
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

                  <td className="w-28 px-2.5 py-2">
                    <Controller
                      control={control}
                      name={`priceSellTiers.${index}.minQty`}
                      render={({ field: f }) => (
                        <Input
                          type="number"
                          min={1}
                          placeholder="Dasar"
                          className="text-right tabular-nums"
                          value={f.value ?? ""}
                          onChange={(e) => {
                            const v = e.target.value.trim();
                            f.onChange(v === "" ? null : parseInt(v, 10));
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

                  <td className="min-w-[130px] px-2.5 py-3 text-right tabular-nums">
                    <div className="font-medium text-foreground">
                      {perBaseStr ?? "-"}
                    </div>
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

                  <td className="min-w-[150px] px-2.5 py-2">
                    <Input
                      placeholder="Catatan opsional"
                      {...register(`priceSellTiers.${index}.notes`)}
                    />
                  </td>

                  <td className="px-2.5 py-2 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={fields.length <= 1}
                      onClick={() => remove(index)}
                      aria-label="Hapus tier harga"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                    </Button>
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
