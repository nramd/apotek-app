"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { DecimalInput } from "@/components/ui/money-input";
import { formatIndonesianNumber } from "@/lib/currency";
import {
  type ConcoctionTemplateFormValues,
  concoctionTemplateInput,
} from "@/lib/validation/prescription";
import type {
  ConcoctionTemplateDto,
  PrescriptionFormLookups,
} from "@/server/prescriptions/dto";

export function ConcoctionTemplateManager({
  templates,
  products,
}: {
  templates: ConcoctionTemplateDto[];
  products: PrescriptionFormLookups["products"];
}) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const firstProduct = products[0];
  const firstUnit =
    firstProduct?.units.find((u) => u.isDefault) ?? firstProduct?.units[0];

  const {
    register,
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ConcoctionTemplateFormValues>({
    resolver: zodResolver(concoctionTemplateInput),
    defaultValues: {
      name: "",
      notes: "",
      outputPackagingKey: "key_bungkus",
      outputPackagingName: "Bungkus",
      ingredients: firstProduct
        ? [
            {
              productId: firstProduct.id,
              packagingUnitId: firstUnit?.id ?? "",
              qty: "1",
              notes: "",
            },
          ]
        : [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "ingredients",
  });

  const watchedIngredients = useWatch({ control, name: "ingredients" }) ?? [];
  const productMap = new Map(products.map((p) => [p.id, p]));

  async function onSubmit(values: ConcoctionTemplateFormValues) {
    setSubmitting(true);
    setServerError(null);
    try {
      const res = await fetch("/api/concoctions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) {
        setServerError(json.error?.message ?? "Gagal menyimpan template racikan.");
        return;
      }
      reset();
      router.refresh();
    } catch {
      setServerError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`Hapus template racikan "${name}"?`)) return;
    await fetch(`/api/concoctions/${id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-4 erp-card p-4"
      >
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Buat Template Racikan Baru
          </h2>
          <p className="text-xs text-muted-foreground">
            Template master tidak memotong stok gudang; bahan dihitung per 1 satuan hasil racikan.
          </p>
        </div>

        {serverError && (
          <p className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {serverError}
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nama Racikan" required error={errors.name?.message}>
            <Input
              placeholder="Mis. Puyer Demam Anak"
              {...register("name")}
            />
          </Field>

          <Field
            label="Satuan Hasil Racikan"
            required
            error={errors.outputPackagingName?.message}
          >
            <Input
              placeholder="Bungkus / Kapsul / Pot"
              {...register("outputPackagingName", {
                onChange: (e) => {
                  const slug = e.target.value
                    .trim()
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "_");
                  setValue("outputPackagingKey", `key_${slug || "unit"}`);
                },
              })}
            />
          </Field>
        </div>

        <Field label="Signa / Aturan Pakai" error={errors.notes?.message}>
          <Textarea
            rows={2}
            placeholder="Mis. 3 x 1 bungkus sehari setelah makan"
            {...register("notes")}
          />
        </Field>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-foreground-secondary">
              Komposisi Bahan (per 1 unit hasil)
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={!firstProduct}
              onClick={() => {
                if (!firstProduct) return;
                append({
                  productId: firstProduct.id,
                  packagingUnitId: firstUnit?.id ?? "",
                  qty: "1",
                  notes: "",
                });
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Bahan
            </Button>
          </div>

          <div className="space-y-2">
            {fields.map((f, idx) => {
              const current = watchedIngredients[idx];
              const prod = productMap.get(current?.productId ?? "");
              const units = prod?.units ?? [];
              return (
                <div
                  key={f.id}
                  className="grid items-start gap-2 rounded-md border border-border bg-surface-subtle/50 p-2 sm:grid-cols-[1.5fr_1fr_0.9fr_auto]"
                >
                  <Select
                    {...register(`ingredients.${idx}.productId`, {
                      onChange: (e) => {
                        const nextP = productMap.get(e.target.value);
                        const defU =
                          nextP?.units.find((u) => u.isDefault) ??
                          nextP?.units[0];
                        if (defU) {
                          setValue(`ingredients.${idx}.packagingUnitId`, defU.id);
                        }
                      },
                    })}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </Select>

                  <Select {...register(`ingredients.${idx}.packagingUnitId`)}>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.label}
                      </option>
                    ))}
                  </Select>

                  <Controller
                    control={control}
                    name={`ingredients.${idx}.qty`}
                    render={({ field }) => (
                      <DecimalInput
                        dp={4}
                        value={field.value ?? "1"}
                        onChange={field.onChange}
                      />
                    )}
                  />

                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={fields.length <= 1}
                    onClick={() => remove(idx)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                  </Button>
                </div>
              );
            })}
          </div>
        </div>

        <Button type="submit" disabled={submitting || !firstProduct}>
          {submitting ? "Menyimpan..." : "Simpan Template Racikan"}
        </Button>
      </form>

      <div className="space-y-3 erp-card p-4">
        <h2 className="text-sm font-semibold text-foreground">
          Daftar Template Racikan ({templates.length})
        </h2>
        {templates.length === 0 ? (
          <p className="rounded-md border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
            Belum ada template racikan tersimpan.
          </p>
        ) : (
          <div className="space-y-2.5">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="rounded-md border border-border p-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-foreground">
                      {tpl.name} ({tpl.outputPackagingName})
                    </p>
                    {tpl.notes && (
                      <p className="text-[11px] text-muted-foreground">
                        Signa: {tpl.notes}
                      </p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(tpl.id, tpl.name)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                  </Button>
                </div>
                <ul className="mt-2 space-y-0.5 border-t border-border pt-1.5 text-[11px] text-muted-foreground">
                  {tpl.ingredients.map((ing) => (
                    <li key={ing.id}>
                      • {ing.productName}:{" "}
                      <span className="font-semibold tabular-nums">
                        {formatIndonesianNumber(ing.qty, 4)} {ing.packagingUnitLabel}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
