"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { DrugClassification } from "@prisma/client";
import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { DecimalInput, MoneyInput } from "@/components/ui/money-input";
import { formatRupiah } from "@/lib/currency";
import { D, roundMoney } from "@/lib/decimal";
import { resolveSellTierPrice } from "@/lib/selling-pricing";
import {
  type PrescriptionFormValues,
  prescriptionInput,
} from "@/lib/validation/prescription";
import type {
  PrescriptionDetail,
  PrescriptionFormLookups,
} from "@/server/prescriptions/dto";

const SIPNAP_SET = new Set<DrugClassification>([
  DrugClassification.NARKOTIKA,
  DrugClassification.PSIKOTROPIKA,
]);

export function PrescriptionForm({
  lookups,
  todayStr,
}: {
  lookups: PrescriptionFormLookups;
  todayStr: string;
}) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const firstProduct = lookups.products[0];
  const firstUnit =
    firstProduct?.units.find((u) => u.isDefault) ?? firstProduct?.units[0];

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<PrescriptionFormValues>({
    resolver: zodResolver(prescriptionInput),
    defaultValues: {
      prescriptionDate: todayStr,
      name: "Resep",
      customerId: lookups.customers[0]?.id ?? "",
      physicianId: lookups.physicians[0]?.id ?? "",
      priceEmbalase: "0",
      priceService: "0",
      priceShipping: "0",
      priceDiscount: "0",
      notes: "",
      items: firstProduct
        ? [
            {
              productId: firstProduct.id,
              packagingUnitId: firstUnit?.id ?? "",
              qty: "1",
              notes: "",
            },
          ]
        : [],
      concoctions: [],
    },
  });

  const {
    fields: itemFields,
    append: appendItem,
    remove: removeItem,
  } = useFieldArray({ control, name: "items" });

  const {
    fields: concFields,
    append: appendConc,
    remove: removeConc,
  } = useFieldArray({ control, name: "concoctions" });

  const watchedItems = useWatch({ control, name: "items" }) ?? [];
  const watchedConcs = useWatch({ control, name: "concoctions" }) ?? [];
  const watchedCustomerId = useWatch({ control, name: "customerId" }) ?? "";
  const watchedPhysicianId = useWatch({ control, name: "physicianId" }) ?? "";
  const watchedEmbalase = useWatch({ control, name: "priceEmbalase" }) ?? "0";
  const watchedService = useWatch({ control, name: "priceService" }) ?? "0";
  const watchedShipping = useWatch({ control, name: "priceShipping" }) ?? "0";
  const watchedDiscount = useWatch({ control, name: "priceDiscount" }) ?? "0";

  const productMap = new Map(lookups.products.map((p) => [p.id, p]));
  const selectedCustomer = lookups.customers.find(
    (c) => c.id === watchedCustomerId,
  );
  const selectedPhysician = lookups.physicians.find(
    (d) => d.id === watchedPhysicianId,
  );

  function calcItemSubtotal(
    productId: string,
    packagingUnitId: string,
    qtyStr: string,
  ) {
    const prod = productMap.get(productId);
    const unit = prod?.units.find((u) => u.id === packagingUnitId);
    if (!prod || !unit) return D(0);
    const qty = D(qtyStr || "0");
    if (qty.lte(0)) return D(0);
    const resolved = resolveSellTierPrice({
      priceSellType: prod.priceSellType,
      unit,
      allUnits: prod.units,
      tiers: prod.tiers,
      qty,
      membershipCode: selectedCustomer?.membershipCode ?? null,
    });
    return roundMoney(resolved.priceSellPerPackage.mul(qty));
  }

  const itemsTotal = watchedItems.reduce(
    (acc, item) =>
      roundMoney(
        acc.add(
          calcItemSubtotal(
            item.productId,
            item.packagingUnitId,
            item.qty || "0",
          ),
        ),
      ),
    D(0),
  );

  const concsTotal = watchedConcs.reduce((acc, conc) => {
    const compSum = (conc.components ?? []).reduce(
      (cAcc, comp) =>
        roundMoney(
          cAcc.add(
            calcItemSubtotal(
              comp.productId,
              comp.packagingUnitId,
              comp.qty || "0",
            ),
          ),
        ),
      D(0),
    );
    return roundMoney(acc.add(compSum));
  }, D(0));

  const grandTotal = roundMoney(
    itemsTotal
      .add(concsTotal)
      .add(D(watchedEmbalase || "0"))
      .add(D(watchedService || "0"))
      .add(D(watchedShipping || "0"))
      .sub(D(watchedDiscount || "0")),
  );

  const hasSipnap =
    watchedItems.some((i) => {
      const p = productMap.get(i.productId);
      return p ? SIPNAP_SET.has(p.drugClassification) : false;
    }) ||
    watchedConcs.some((c) =>
      (c.components ?? []).some((comp) => {
        const p = productMap.get(comp.productId);
        return p ? SIPNAP_SET.has(p.drugClassification) : false;
      }),
    );

  const sipnapReady = Boolean(
    selectedCustomer?.address?.trim() &&
      selectedPhysician?.address?.trim() &&
      selectedPhysician?.sip?.trim(),
  );

  function addConcoctionFromTemplate(templateId: string) {
    const tpl = lookups.templates.find((t) => t.id === templateId);
    if (!tpl) return;
    appendConc({
      templateId: tpl.id,
      name: tpl.name,
      notes: tpl.notes ?? "",
      qty: "1",
      packagingUnitLabel: tpl.outputPackagingName,
      components: tpl.ingredients.map((ing) => ({
        productId: ing.productId,
        packagingUnitId: ing.packagingUnitId,
        qty: ing.qty,
        notes: ing.notes ?? "",
      })),
    });
  }

  async function onSubmit(values: PrescriptionFormValues) {
    setSubmitting(true);
    setServerError(null);
    try {
      const res = await fetch("/api/prescriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const json = (await res.json()) as {
        data?: PrescriptionDetail;
        error?: { message: string };
      };
      if (!res.ok) {
        setServerError(json.error?.message ?? "Gagal menyimpan resep.");
        return;
      }
      if (json.data) {
        router.push(`/resep/${json.data.id}`);
      } else {
        router.push("/resep");
      }
      router.refresh();
    } catch {
      setServerError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  if (lookups.customers.length === 0 || lookups.physicians.length === 0) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-xs text-amber-900">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div className="space-y-2">
            <p className="font-semibold">
              Data Pasien atau Dokter Belum Tersedia
            </p>
            <p>
              Pelayanan resep membutuhkan minimal 1 data Pasien dan 1 Dokter (dengan No. SIP).
            </p>
            <div className="flex flex-wrap gap-2">
              {lookups.customers.length === 0 && (
                <Link
                  href="/master/kontak/baru?tab=pasien"
                  className="inline-flex h-8.5 items-center rounded-[10px] bg-primary px-3 font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover"
                >
                  + Registrasi Pasien
                </Link>
              )}
              {lookups.physicians.length === 0 && (
                <Link
                  href="/master/kontak/baru?tab=dokter"
                  className="inline-flex h-8 items-center rounded-lg border border-border bg-surface shadow-2xs transition-colors px-3 font-semibold text-foreground-secondary hover:bg-surface-subtle"
                >
                  + Tambah Dokter
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      {serverError && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {serverError}
        </div>
      )}

      {hasSipnap && !sipnapReady && (
        <div className="rounded-md border border-purple-200 bg-purple-50 px-4 py-3 text-xs text-purple-900">
          <span className="font-semibold">Peringatan SIPNAP:</span> Resep ini
          mengandung Narkotika/Psikotropika. Pastikan alamat Pasien serta alamat
          &amp; No. SIP Dokter terisi lengkap di Master Kontak.
        </div>
      )}

      <section className="erp-card p-4">
        <h2 className="mb-3 text-sm font-semibold text-foreground">
          1. Identitas Resep, Pasien &amp; Dokter
        </h2>
        <div className="grid gap-3 md:grid-cols-4">
          <Field
            label="Pasien"
            required
            error={errors.customerId?.message}
            className="md:col-span-2"
          >
            <Select {...register("customerId")}>
              {lookups.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.medicalRecordCode})
                  {c.address ? "" : " — Alamat kosong"}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label="Dokter Penulis Resep"
            required
            error={errors.physicianId?.message}
            className="md:col-span-2"
          >
            <Select {...register("physicianId")}>
              {lookups.physicians.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} (SIP: {d.sip})
                  {d.address ? "" : " — Alamat kosong"}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Judul / Keterangan Resep" error={errors.name?.message}>
            <Input {...register("name")} />
          </Field>

          <Field
            label="Tanggal Resep"
            required
            error={errors.prescriptionDate?.message}
          >
            <Input type="date" {...register("prescriptionDate")} />
          </Field>

          <Field label="Catatan Resep" className="md:col-span-2">
            <Input
              placeholder="Catatan tambahan apoteker..."
              {...register("notes")}
            />
          </Field>
        </div>
      </section>

      {/* Obat Non-Racikan */}
      <section className="erp-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              2. Obat Non-Racikan (Paten / Jadi)
            </h2>
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={!firstProduct}
            onClick={() => {
              if (!firstProduct) return;
              appendItem({
                productId: firstProduct.id,
                packagingUnitId: firstUnit?.id ?? "",
                qty: "1",
                notes: "",
              });
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Obat
          </Button>
        </div>

        {itemFields.length > 0 && (
          <div className="space-y-2">
            {itemFields.map((f, idx) => {
              const current = watchedItems[idx];
              const prod = productMap.get(current?.productId ?? "");
              const units = prod?.units ?? [];
              const sub = current
                ? calcItemSubtotal(
                    current.productId,
                    current.packagingUnitId,
                    current.qty || "0",
                  )
                : D(0);

              return (
                <div
                  key={f.id}
                  className="grid items-center gap-2 rounded-md border border-border bg-surface-subtle/50 p-2 md:grid-cols-[1.5fr_1fr_0.8fr_1.2fr_0.9fr_auto]"
                >
                  <Select
                    {...register(`items.${idx}.productId`, {
                      onChange: (e) => {
                        const np = productMap.get(e.target.value);
                        const du =
                          np?.units.find((u) => u.isDefault) ?? np?.units[0];
                        if (du) setValue(`items.${idx}.packagingUnitId`, du.id);
                      },
                    })}
                  >
                    {lookups.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </Select>

                  <Select {...register(`items.${idx}.packagingUnitId`)}>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.label}
                      </option>
                    ))}
                  </Select>

                  <Controller
                    control={control}
                    name={`items.${idx}.qty`}
                    render={({ field }) => (
                      <DecimalInput
                        dp={4}
                        value={field.value ?? "1"}
                        onChange={field.onChange}
                      />
                    )}
                  />

                  <Input
                    placeholder="Signa / aturan pakai"
                    {...register(`items.${idx}.notes`)}
                  />

                  <div className="text-right font-semibold tabular-nums text-xs text-foreground">
                    {formatRupiah(sub.toFixed(2))}
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeItem(idx)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Racikan */}
      <section className="erp-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              3. Obat Racikan
            </h2>
            <p className="text-xs text-muted-foreground">
              Tambahkan racikan dari template atau racikan baru; qty bahan adalah total bahan terpakai.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {lookups.templates.length > 0 && (
              <Select
                aria-label="Muat template racikan"
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) {
                    addConcoctionFromTemplate(e.target.value);
                    e.target.value = "";
                  }
                }}
                className="w-52"
              >
                <option value="">+ Dari Template Racikan...</option>
                {lookups.templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.outputPackagingName})
                  </option>
                ))}
              </Select>
            )}
            <Button
              variant="secondary"
              size="sm"
              disabled={!firstProduct}
              onClick={() => {
                if (!firstProduct) return;
                appendConc({
                  templateId: null,
                  name: `Racikan ${concFields.length + 1}`,
                  notes: "",
                  qty: "1",
                  packagingUnitLabel: "Bungkus",
                  components: [
                    {
                      productId: firstProduct.id,
                      packagingUnitId: firstUnit?.id ?? "",
                      qty: "1",
                      notes: "",
                    },
                  ],
                });
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Racikan Baru
            </Button>
          </div>
        </div>

        {concFields.map((concField, cIdx) => {
          const conc = watchedConcs[cIdx];
          const comps = conc?.components ?? [];

          return (
            <div
              key={concField.id}
              className="space-y-3 rounded-md border border-border bg-surface-subtle/50 p-3"
            >
              <div className="grid gap-2 md:grid-cols-[1.4fr_0.8fr_0.9fr_1.4fr_auto]">
                <Input
                  placeholder="Nama racikan"
                  {...register(`concoctions.${cIdx}.name`)}
                />
                <Controller
                  control={control}
                  name={`concoctions.${cIdx}.qty`}
                  render={({ field }) => (
                    <DecimalInput
                      dp={2}
                      value={field.value ?? "1"}
                      onChange={field.onChange}
                    />
                  )}
                />
                <Input
                  placeholder="Satuan (Bungkus)"
                  {...register(`concoctions.${cIdx}.packagingUnitLabel`)}
                />
                <Input
                  placeholder="Signa racikan"
                  {...register(`concoctions.${cIdx}.notes`)}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removeConc(cIdx)}
                >
                  <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                </Button>
              </div>

              <div className="space-y-2 rounded-lg border border-border bg-surface-subtle p-2.5">
                {comps.map((comp, compIdx) => {
                  const prod = productMap.get(comp.productId);
                  const units = prod?.units ?? [];
                  return (
                    <div
                      key={`${concField.id}-${compIdx}`}
                      className="grid items-center gap-2 sm:grid-cols-[1.5fr_1fr_0.9fr_auto]"
                    >
                      <Select
                        {...register(
                          `concoctions.${cIdx}.components.${compIdx}.productId`,
                          {
                            onChange: (e) => {
                              const np = productMap.get(e.target.value);
                              const du =
                                np?.units.find((u) => u.isDefault) ??
                                np?.units[0];
                              if (du) {
                                setValue(
                                  `concoctions.${cIdx}.components.${compIdx}.packagingUnitId`,
                                  du.id,
                                );
                              }
                            },
                          },
                        )}
                      >
                        {lookups.products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </Select>

                      <Select
                        {...register(
                          `concoctions.${cIdx}.components.${compIdx}.packagingUnitId`,
                        )}
                      >
                        {units.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.label}
                          </option>
                        ))}
                      </Select>

                      <Controller
                        control={control}
                        name={`concoctions.${cIdx}.components.${compIdx}.qty`}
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
                        disabled={comps.length <= 1}
                        onClick={() => {
                          const next = comps.filter((_, i) => i !== compIdx);
                          setValue(`concoctions.${cIdx}.components`, next);
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    </div>
                  );
                })}
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!firstProduct}
                  onClick={() => {
                    if (!firstProduct) return;
                    setValue(`concoctions.${cIdx}.components`, [
                      ...comps,
                      {
                        productId: firstProduct.id,
                        packagingUnitId: firstUnit?.id ?? "",
                        qty: "1",
                        notes: "",
                      },
                    ]);
                  }}
                >
                  <Plus className="h-3 w-3" />
                  Tambah Bahan Racikan
                </Button>
              </div>
            </div>
          );
        })}
      </section>

      {/* Biaya & Simpan */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="erp-card p-4 grid gap-3 sm:grid-cols-2">
          <Field label="Embalase Resep">
            <Controller
              control={control}
              name="priceEmbalase"
              render={({ field }) => (
                <MoneyInput value={field.value ?? "0"} onChange={field.onChange} />
              )}
            />
          </Field>
          <Field label="Jasa Apoteker / Racik">
            <Controller
              control={control}
              name="priceService"
              render={({ field }) => (
                <MoneyInput value={field.value ?? "0"} onChange={field.onChange} />
              )}
            />
          </Field>
          <Field label="Ongkos Kirim">
            <Controller
              control={control}
              name="priceShipping"
              render={({ field }) => (
                <MoneyInput value={field.value ?? "0"} onChange={field.onChange} />
              )}
            />
          </Field>
          <Field label="Diskon Resep">
            <Controller
              control={control}
              name="priceDiscount"
              render={({ field }) => (
                <MoneyInput value={field.value ?? "0"} onChange={field.onChange} />
              )}
            />
          </Field>
        </div>

        <div className="flex flex-col justify-between erp-card p-4 text-xs">
          <div className="space-y-1.5">
            <div className="flex justify-between text-muted-foreground">
              <span>Obat Non-Racikan</span>
              <span className="tabular-nums font-medium">
                {formatRupiah(itemsTotal.toFixed(2))}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Komponen Racikan</span>
              <span className="tabular-nums font-medium">
                {formatRupiah(concsTotal.toFixed(2))}
              </span>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-foreground">
              <span>Estimasi Total Resep</span>
              <span className="tabular-nums text-primary">
                {formatRupiah(grandTotal.toFixed(2))}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Resep disimpan dengan status OPEN tanpa memotong stok gudang.
            </p>
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => router.push("/resep")}>
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Menyimpan..." : "Simpan Resep (OPEN)"}
            </Button>
          </div>
        </div>
      </section>
    </form>
  );
}
