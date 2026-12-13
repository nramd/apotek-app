"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  DrugClassification,
  PriceChannel,
  PriceSellType,
  SalesCommissionType,
} from "@prisma/client";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Plus,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, type FieldPath, useForm, useWatch } from "react-hook-form";
import {
  findLargestBuyUnitIndex,
  HppConversionSection,
  type HppInputMode,
} from "@/components/products/hpp-conversion-section";
import { PackagingUnitsField } from "@/components/products/packaging-units-field";
import { PriceTiersField } from "@/components/products/price-tiers-field";
import { getDrugClassLabel } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Checkbox,
  Field,
  Input,
  Select,
  Textarea,
} from "@/components/ui/form-controls";
import { MoneyInput } from "@/components/ui/money-input";
import { D } from "@/lib/decimal";
import {
  computeBaseHppFromBuyPrice,
  computePackageHpp,
  formatUnitRatioPlain,
} from "@/lib/pharmacy-semantics";
import {
  DRUG_CLASSIFICATIONS_REQUIRING_RX,
  type ProductFormValues,
  productInput,
} from "@/lib/validation/product";
import type { ProductDetail, ProductFormLookups } from "@/server/products/dto";

const CLASSIFICATIONS = Object.values(DrugClassification);

function buildDefaultValues(product?: ProductDetail): ProductFormValues {
  if (!product) {
    return {
      name: "",
      productType: "Obat",
      sku: "",
      barcode: "",
      nie: "",
      manufacturer: "",
      sediaan: "",
      zatAktif: "",
      drugClassification: DrugClassification.BIASA,
      isPrescriptionRequired: false,
      indication: "",
      notes: "",
      rackLocationId: null,
      taxId: null,
      categoryIds: [],
      priceBuyRef: "0",
      priceHet: "0",
      priceSellType: PriceSellType.AUTOMATIC,
      salesCommissionType: SalesCommissionType.NONE,
      salesCommissionValue: "0",
      stockMinimum: 0,
      stockMaximum: 0,
      targetRestockPeriod: 7,
      allowedToSell: true,
      displayInCatalog: false,
      packagingUnits: [
        {
          code: "key_strip",
          label: "Strip",
          isDefault: true,
          isBpomReportingUnit: true,
          dividend: "1",
          divisor: "1",
        },
        {
          code: "key_box",
          label: "Box",
          isDefault: false,
          isBpomReportingUnit: false,
          dividend: "10",
          divisor: "1",
        },
      ],
      priceSellTiers: [
        {
          unitCode: "key_strip",
          channel: PriceChannel.OFFLINE,
          value: "0",
          minQty: null,
          membershipCode: null,
          notes: null,
        },
      ],
      ignoreBarcodeDuplicatedWarning: false,
    };
  }

  return {
    name: product.name,
    productType: product.productType,
    sku: product.sku ?? "",
    barcode: product.barcode ?? "",
    nie: product.nie ?? "",
    manufacturer: product.manufacturer ?? "",
    sediaan: product.sediaan ?? "",
    zatAktif: product.zatAktif ?? "",
    drugClassification: product.drugClassification,
    isPrescriptionRequired: product.isPrescriptionRequired,
    indication: product.indication ?? "",
    notes: product.notes ?? "",
    rackLocationId: product.rackLocationId,
    taxId: product.taxId,
    categoryIds: product.categoryIds,
    priceBuyRef: product.priceBuyRef,
    priceHet: product.priceHet,
    priceSellType: product.priceSellType,
    salesCommissionType: product.salesCommissionType,
    salesCommissionValue: product.salesCommissionValue,
    stockMinimum: product.stockMinimum,
    stockMaximum: product.stockMaximum,
    targetRestockPeriod: product.targetRestockPeriod,
    allowedToSell: product.allowedToSell,
    displayInCatalog: product.displayInCatalog,
    packagingUnits: product.units.map((u) => ({
      id: u.id,
      code: u.code,
      label: u.label,
      isDefault: u.isDefault,
      isBpomReportingUnit: u.isBpomReportingUnit,
      dividend: u.dividend,
      divisor: u.divisor,
    })),
    priceSellTiers: product.priceSellTiers.map((t) => ({
      id: t.id,
      unitCode: t.unitCode,
      channel: t.channel,
      value: t.value,
      minQty: t.minQty,
      membershipCode: t.membershipCode,
      notes: t.notes,
    })),
    ignoreBarcodeDuplicatedWarning: false,
  };
}

function deriveInitialHppState(
  mode: "create" | "edit",
  product?: ProductDetail,
): { hppMode: HppInputMode; trackedBuyCode: string; buyPrice: string } {
  if (product) {
    const mappedUnits: ProductFormValues["packagingUnits"] = product.units.map(
      (u) => ({
        id: u.id,
        code: u.code,
        label: u.label,
        isDefault: u.isDefault,
        isBpomReportingUnit: u.isBpomReportingUnit,
        dividend: u.dividend,
        divisor: u.divisor,
      }),
    );
    const buyIdx = findLargestBuyUnitIndex(mappedUnits);
    if (buyIdx >= 0) {
      const buyUnit = mappedUnits[buyIdx]!;
      const buyHpp = D(product.priceBuyRef || "0").gt(0)
        ? computePackageHpp(product.priceBuyRef, buyUnit)
        : "0";
      return {
        hppMode: "CONVERTED",
        trackedBuyCode: buyUnit.code,
        buyPrice: buyHpp,
      };
    }
    return {
      hppMode: "DIRECT",
      trackedBuyCode: "key_box",
      buyPrice: "0",
    };
  }

  return {
    hppMode: mode === "create" ? "CONVERTED" : "DIRECT",
    trackedBuyCode: "key_box",
    buyPrice: "0",
  };
}

export function ProductForm({
  mode,
  lookups,
  product,
}: {
  mode: "create" | "edit";
  lookups: ProductFormLookups;
  product?: ProductDetail;
}) {
  const router = useRouter();
  const [categories, setCategories] = useState(lookups.categories);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [addingCategory, setAddingCategory] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [barcodeWarning, setBarcodeWarning] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [formResetKey, setFormResetKey] = useState(0);
  const [showAdvancedUnits, setShowAdvancedUnits] = useState(false);
  const [initialHpp] = useState(() => deriveInitialHppState(mode, product));
  const [hppMode, setHppMode] = useState<HppInputMode>(initialHpp.hppMode);
  const [trackedBuyCode, setTrackedBuyCode] = useState<string>(
    initialHpp.trackedBuyCode,
  );
  const [buyPrice, setBuyPrice] = useState<string>(initialHpp.buyPrice);
  const [successModal, setSuccessModal] = useState<{
    mode: "create" | "edit";
    productId: string;
    productName: string;
  } | null>(null);

  const lockedUnitIds = new Set(
    (product?.units ?? []).filter((u) => u.locked).map((u) => u.id),
  );

  const {
    register,
    control,
    handleSubmit,
    getValues,
    setValue,
    setError,
    reset,
    trigger,
    formState: { errors, isSubmitted },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productInput),
    defaultValues: buildDefaultValues(product),
  });

  const selectedClassification = useWatch({ control, name: "drugClassification" });
  const selectedCategoryIds = useWatch({ control, name: "categoryIds" }) ?? [];
  const watchedUnits = useWatch({ control, name: "packagingUnits" }) ?? [];
  const defaultUnit = watchedUnits.find((u) => u.isDefault) ?? watchedUnits[0];
  const defaultUnitLabel = defaultUnit?.label?.trim() || "Satuan Dasar";
  const isAdvancedUnitsOpen =
    showAdvancedUnits || Boolean(errors.packagingUnits);
  const forcePrescription =
    DRUG_CLASSIFICATIONS_REQUIRING_RX.has(selectedClassification);

  function revalidateTiersIfActive() {
    if (isSubmitted || Boolean(errors.priceSellTiers)) {
      void trigger("priceSellTiers");
    }
  }

  async function handleAddCategory() {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    setAddingCategory(true);
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const json = (await res.json()) as {
        data?: { id: string; name: string };
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setServerError(json.error?.message ?? "Gagal menambah kategori.");
        return;
      }
      setCategories((prev) =>
        [...prev, json.data!].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setValue("categoryIds", [...selectedCategoryIds, json.data.id]);
      setNewCategoryName("");
    } finally {
      setAddingCategory(false);
    }
  }

  async function submitValues(
    values: ProductFormValues,
    overrideIgnoreBarcode = false,
  ) {
    setSubmitting(true);
    setServerError(null);
    setBarcodeWarning(null);

    const payload = {
      ...values,
      ignoreBarcodeDuplicatedWarning:
        overrideIgnoreBarcode || values.ignoreBarcodeDuplicatedWarning,
    };

    try {
      const url =
        mode === "create"
          ? "/api/products"
          : `/api/products/${product!.id}`;
      const res = await fetch(url, {
        method: mode === "create" ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as {
        data?: ProductDetail;
        error?: {
          code: string;
          message: string;
          fieldErrors?: Record<string, string[]>;
        };
      };

      if (!res.ok) {
        if (json.error?.code === "BARCODE_DUPLICATE") {
          setBarcodeWarning(json.error.message);
          return;
        }
        if (json.error?.fieldErrors) {
          for (const [path, messages] of Object.entries(
            json.error.fieldErrors,
          )) {
            if (messages[0]) {
              setError(path as FieldPath<ProductFormValues>, {
                message: messages[0],
              });
            }
          }
        }
        setServerError(json.error?.message ?? "Gagal menyimpan produk.");
        return;
      }

      if (mode === "create" && json.data) {
        const savedId = json.data.id;
        const savedName = json.data.name;
        const resetHpp = deriveInitialHppState("create");
        reset(buildDefaultValues());
        setHppMode(resetHpp.hppMode);
        setTrackedBuyCode(resetHpp.trackedBuyCode);
        setBuyPrice(resetHpp.buyPrice);
        setNewCategoryName("");
        setShowAdvancedUnits(false);
        setFormResetKey((prev) => prev + 1);
        window.scrollTo({ top: 0, behavior: "smooth" });
        setSuccessModal({
          mode: "create",
          productId: savedId,
          productName: savedName,
        });
        router.refresh();
        return;
      }

      if (mode === "edit" && json.data) {
        setSuccessModal({
          mode: "edit",
          productId: json.data.id,
          productName: json.data.name,
        });
      }
      router.refresh();
    } catch {
      setServerError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!product) return;
    if (!window.confirm(`Hapus produk "${product.name}"?`)) return;
    setDeleting(true);
    setServerError(null);
    try {
      const res = await fetch(`/api/products/${product.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message: string } };
        setServerError(json.error?.message ?? "Gagal menghapus produk.");
        return;
      }
      router.push("/master/produk");
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  function handleCloseSuccessModal() {
    const currentModal = successModal;
    setSuccessModal(null);
    if (currentModal?.mode === "edit") {
      router.push("/master/produk");
      router.refresh();
    }
  }

  const hasFormErrors = Object.keys(errors).length > 0;

  return (
    <>
      {successModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-save-alert-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3
                  id="product-save-alert-title"
                  className="text-base font-bold text-heading"
                >
                  {successModal.mode === "create"
                    ? "Produk Berhasil Disimpan"
                    : "Perubahan Berhasil Disimpan"}
                </h3>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {successModal.mode === "create" ? (
                    <>
                      Produk{" "}
                      <span className="font-semibold text-foreground">
                        {successModal.productName}
                      </span>{" "}
                      berhasil disimpan. Seluruh kolom form telah dikosongkan
                      untuk menginput produk berikutnya.
                    </>
                  ) : (
                    <>
                      Perubahan pada produk{" "}
                      <span className="font-semibold text-foreground">
                        {successModal.productName}
                      </span>{" "}
                      berhasil disimpan.
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              {successModal.mode === "create" && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const targetId = successModal.productId;
                    setSuccessModal(null);
                    router.push(`/master/produk/${targetId}`);
                  }}
                >
                  Lihat Detail Produk
                </Button>
              )}
              <Button size="sm" onClick={handleCloseSuccessModal}>
                {successModal.mode === "create"
                  ? "OK, Input Produk Lagi"
                  : "OK, Kembali ke Master Produk"}
              </Button>
            </div>
          </div>
        </div>
      )}

      <form
        key={formResetKey}
        onSubmit={handleSubmit((vals) => submitValues(vals, false))}
        className="space-y-5"
      >
      {serverError && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {serverError}
        </div>
      )}

      {barcodeWarning && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
            <span>{barcodeWarning}</span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={submitting}
            onClick={handleSubmit((vals) => submitValues(vals, true))}
          >
            Tetap Simpan dengan Barcode Sama
          </Button>
        </div>
      )}

      {/* Seksi 1: Identitas Produk */}
      <section className="erp-card p-4">
        <h2 className="mb-3 text-sm font-semibold text-foreground">
          1. Identitas & Informasi Farmasi
        </h2>
        <div className="grid gap-3 md:grid-cols-3">
          <Field
            label="Nama Produk"
            required
            error={errors.name?.message}
            className="md:col-span-2"
          >
            <Input
              placeholder="Mis. Paracetamol 500mg"
              {...register("name")}
            />
          </Field>

          <Field label="Jenis Produk" error={errors.productType?.message}>
            <Input placeholder="Obat / Alkes" {...register("productType")} />
          </Field>

          <Field label="SKU" error={errors.sku?.message}>
            <Input
              placeholder="OBT-PCM-500"
              className="font-mono"
              {...register("sku")}
            />
          </Field>

          <Field label="Barcode" error={errors.barcode?.message}>
            <Input
              placeholder="8991234560011"
              className="font-mono"
              {...register("barcode")}
            />
          </Field>

          <Field label="No. Izin Edar (NIE BPOM)" error={errors.nie?.message}>
            <Input placeholder="DBL..." {...register("nie")} />
          </Field>

          <Field label="Zat Aktif" error={errors.zatAktif?.message}>
            <Input placeholder="Paracetamol" {...register("zatAktif")} />
          </Field>

          <Field label="Sediaan / Kekuatan" error={errors.sediaan?.message}>
            <Input placeholder="Tablet 500mg" {...register("sediaan")} />
          </Field>

          <Field label="Pabrikan / Prinsipal" error={errors.manufacturer?.message}>
            <Input placeholder="AFI Farma" {...register("manufacturer")} />
          </Field>
        </div>
      </section>

      {/* Seksi 2: Klasifikasi, Rak, Pajak & Kategori */}
      <section className="erp-card p-4">
        <h2 className="mb-3 text-sm font-semibold text-foreground">
          2. Klasifikasi Obat, Lokasi Rak & Pajak
        </h2>
        <div className="grid gap-3 md:grid-cols-3">
          <Field
            label="Golongan Obat"
            required
            error={errors.drugClassification?.message}
          >
            <Select
              {...register("drugClassification", {
                onChange: (e) => {
                  const val = e.target.value as DrugClassification;
                  if (DRUG_CLASSIFICATIONS_REQUIRING_RX.has(val)) {
                    setValue("isPrescriptionRequired", true);
                  }
                  revalidateTiersIfActive();
                },
              })}
            >
              {CLASSIFICATIONS.map((cls) => (
                <option key={cls} value={cls}>
                  {getDrugClassLabel(cls)}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Lokasi Rak" error={errors.rackLocationId?.message}>
            <Controller
              control={control}
              name="rackLocationId"
              render={({ field }) => (
                <Select
                  value={field.value ?? ""}
                  onChange={(e) =>
                    field.onChange(e.target.value === "" ? null : e.target.value)
                  }
                >
                  <option value="">-- Pilih Rak --</option>
                  {lookups.racks.map((rack) => (
                    <option key={rack.id} value={rack.id}>
                      {rack.warehouseName} — {rack.name}
                    </option>
                  ))}
                </Select>
              )}
            />
          </Field>

          <Field label="Pajak Penjualan/Beli" error={errors.taxId?.message}>
            <Controller
              control={control}
              name="taxId"
              render={({ field }) => (
                <Select
                  value={field.value ?? ""}
                  onChange={(e) =>
                    field.onChange(e.target.value === "" ? null : e.target.value)
                  }
                >
                  <option value="">-- Pilih Pajak --</option>
                  {lookups.taxes.map((tax) => (
                    <option key={tax.id} value={tax.id}>
                      {tax.label} ({tax.percentage}%)
                    </option>
                  ))}
                </Select>
              )}
            />
          </Field>
        </div>

        <div className="mt-3 flex flex-wrap gap-5">
          <Controller
            control={control}
            name="isPrescriptionRequired"
            render={({ field }) => (
              <Checkbox
                label={
                  forcePrescription
                    ? "Wajib Resep Dokter (otomatis untuk golongan ini)"
                    : "Wajib Resep Dokter"
                }
                checked={forcePrescription ? true : field.value}
                disabled={forcePrescription}
                onChange={(e) => field.onChange(e.target.checked)}
              />
            )}
          />
          <Controller
            control={control}
            name="allowedToSell"
            render={({ field }) => (
              <Checkbox
                label="Aktif Dijual di Kasir"
                checked={field.value}
                onChange={(e) => field.onChange(e.target.checked)}
              />
            )}
          />
          <Controller
            control={control}
            name="displayInCatalog"
            render={({ field }) => (
              <Checkbox
                label="Tampilkan di Katalog"
                checked={field.value}
                onChange={(e) => field.onChange(e.target.checked)}
              />
            )}
          />
        </div>

        <div className="mt-4 space-y-2 border-t border-border pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-foreground-secondary">
              Kategori Produk
            </span>
            <div className="flex items-center gap-1.5">
              <Input
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="Kategori baru..."
                className="h-8 w-44 text-xs"
              />
              <Button
                variant="secondary"
                size="sm"
                disabled={addingCategory || !newCategoryName.trim()}
                onClick={handleAddCategory}
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => {
              const checked = selectedCategoryIds.includes(cat.id);
              return (
                <label
                  key={cat.id}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
                    checked
                      ? "border-primary-border bg-primary-soft font-medium text-primary"
                      : "border-border bg-surface-subtle text-foreground-secondary"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      const next = e.target.checked
                        ? [...selectedCategoryIds, cat.id]
                        : selectedCategoryIds.filter((id) => id !== cat.id);
                      setValue("categoryIds", next);
                    }}
                    className="h-3.5 w-3.5 rounded text-primary"
                  />
                  {cat.name}
                </label>
              );
            })}
          </div>
        </div>
      </section>

      {/* Seksi 3: HPP, Konversi Satuan, HET & Batas Stok */}
      <section className="erp-card space-y-4 p-4">
        <h2 className="text-sm font-semibold text-foreground">
          3. HPP, Konversi Satuan, HET &amp; Batas Stok
        </h2>

        <HppConversionSection
          control={control}
          getValues={getValues}
          setValue={setValue}
          errors={errors}
          unitCatalogs={lookups.unitCatalogs}
          hasStockLots={product?.hasStockLots ?? false}
          lockedUnitIds={lockedUnitIds}
          hppMode={hppMode}
          onHppModeChange={setHppMode}
          trackedBuyCode={trackedBuyCode}
          onTrackedBuyCodeChange={setTrackedBuyCode}
          buyPrice={buyPrice}
          onBuyPriceChange={setBuyPrice}
        />

        <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2 md:grid-cols-4">
          <Field
            label={`HET (per ${defaultUnitLabel})`}
            error={errors.priceHet?.message}
          >
            <Controller
              control={control}
              name="priceHet"
              render={({ field }) => (
                <MoneyInput
                  value={field.value ?? "0"}
                  onChange={(val) => {
                    field.onChange(val);
                    revalidateTiersIfActive();
                  }}
                />
              )}
            />
          </Field>

          <Field label="Stok Minimum" error={errors.stockMinimum?.message}>
            <Input
              type="number"
              min={0}
              className="text-right tabular-nums"
              {...register("stockMinimum", { valueAsNumber: true })}
            />
          </Field>

          <Field label="Stok Maksimum" error={errors.stockMaximum?.message}>
            <Input
              type="number"
              min={0}
              className="text-right tabular-nums"
              {...register("stockMaximum", { valueAsNumber: true })}
            />
          </Field>

          <Field
            label="Periode Restock (Hari)"
            error={errors.targetRestockPeriod?.message}
          >
            <Input
              type="number"
              min={1}
              className="text-right tabular-nums"
              {...register("targetRestockPeriod", { valueAsNumber: true })}
            />
          </Field>
        </div>
      </section>

      {/* Seksi 4: Multi-Satuan Lanjutan (Opsional / Dilipat) */}
      <section className="erp-card overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAdvancedUnits((prev) => !prev)}
          aria-expanded={isAdvancedUnitsOpen}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-subtle/60"
        >
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              4. Pengaturan Multi-Satuan Lanjutan (Opsional — untuk 3+ Satuan)
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Satuan aktif:{" "}
              <span className="font-medium text-foreground-secondary">
                {watchedUnits
                  .map((u) => {
                    if (u.isDefault) {
                      return `${u.label || u.code} (Dasar)`;
                    }
                    const ratioText = formatUnitRatioPlain(
                      u.dividend,
                      u.divisor,
                    );
                    return `${u.label || u.code} (${ratioText} ${defaultUnitLabel})`;
                  })
                  .join(" · ")}
              </span>
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground-secondary">
            {isAdvancedUnitsOpen ? "Tutup" : "Buka"}
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                isAdvancedUnitsOpen ? "rotate-180" : ""
              }`}
            />
          </span>
        </button>

        {isAdvancedUnitsOpen && (
          <div className="border-t border-border p-4">
            <PackagingUnitsField
              control={control}
              register={register}
              getValues={getValues}
              setValue={setValue}
              errors={errors}
              hasStockLots={product?.hasStockLots ?? false}
              lockedUnitIds={lockedUnitIds}
              unitCatalogs={lookups.unitCatalogs}
              hppMode={hppMode}
              activeBuyUnitCode={trackedBuyCode}
              onConversionChange={(unitCode, nextConv) => {
                if (
                  hppMode === "CONVERTED" &&
                  unitCode.toLowerCase() === trackedBuyCode.toLowerCase()
                ) {
                  try {
                    if (D(nextConv || "0").gt(0)) {
                      setValue(
                        "priceBuyRef",
                        computeBaseHppFromBuyPrice(buyPrice, nextConv),
                        { shouldDirty: true, shouldValidate: true },
                      );
                    }
                  } catch {
                    // Abaikan input sementara
                  }
                }
              }}
            />
          </div>
        )}
      </section>

      {/* Seksi 5: Harga Jual Bertingkat */}
      <section className="erp-card p-4">
        <PriceTiersField
          control={control}
          register={register}
          setValue={setValue}
          errors={errors}
        />
      </section>

      {/* Seksi 6: Indikasi & Catatan */}
      <section className="erp-card p-4">
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Indikasi Medis" error={errors.indication?.message}>
            <Textarea rows={2} {...register("indication")} />
          </Field>
          <Field label="Catatan Internal" error={errors.notes?.message}>
            <Textarea rows={2} {...register("notes")} />
          </Field>
        </div>
      </section>

      {hasFormErrors && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          Ada kolom yang belum valid. Periksa pesan error berwarna merah di atas sebelum menyimpan.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {mode === "edit" && product && (
            <Button
              variant="danger"
              disabled={deleting}
              onClick={handleDelete}
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? "Menghapus..." : "Hapus Produk"}
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => router.push("/master/produk")}
          >
            Batal
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting
              ? "Menyimpan..."
              : mode === "create"
                ? "Simpan Produk"
                : "Simpan Perubahan"}
          </Button>
        </div>
      </div>
    </form>
    </>
  );
}
