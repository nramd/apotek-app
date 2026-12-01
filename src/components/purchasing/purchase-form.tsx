"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  DiscountType,
  PaymentMethod,
  PurchaseInvoiceStatus,
  TaxType,
} from "@prisma/client";
import { AlertTriangle, ImagePlus, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Controller,
  type FieldPath,
  useFieldArray,
  useForm,
  useWatch,
} from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Checkbox,
  Field,
  Input,
  Select,
  Textarea,
} from "@/components/ui/form-controls";
import { DecimalInput, MoneyInput } from "@/components/ui/money-input";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import {
  D,
  applyDiscount,
  pricePerPackage,
  purchaseLineTax,
  roundMoney,
  roundQty,
  toBaseQty,
} from "@/lib/decimal";
import {
  type PurchaseInvoiceFormValues,
  purchaseInvoiceInput,
} from "@/lib/validation/purchasing";
import type {
  PurchaseFormLookups,
  PurchaseInvoiceDetail,
  PurchaseOrderDetail,
} from "@/server/purchasing/dto";

function addDaysToIso(dateStr: string, days: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function PurchaseForm({
  lookups,
  todayStr,
  initialPo,
}: {
  lookups: PurchaseFormLookups;
  todayStr: string;
  initialPo?: PurchaseOrderDetail | null;
}) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const defaultWarehouseId =
    initialPo?.warehouseId ??
    lookups.warehouses.find((w) => w.isDefault)?.id ??
    lookups.warehouses[0]?.id ??
    "";
  const initialSupplierId =
    initialPo?.supplierId ?? lookups.suppliers[0]?.id ?? "";
  const initialSupplier = lookups.suppliers.find(
    (s) => s.id === initialSupplierId,
  );
  const firstProduct = lookups.products[0];
  const firstUnit =
    firstProduct?.units.find((u) => !u.isDefault) ?? firstProduct?.units[0];

  const defaultBaseValue =
    firstProduct && firstUnit
      ? pricePerPackage(firstProduct.priceBuyRef, firstUnit).toFixed(2)
      : "0";

  const initialItems =
    initialPo && initialPo.items.length > 0
      ? initialPo.items.map((it) => {
          const prod = lookups.products.find((p) => p.id === it.productId);
          const remainingQty = D(it.qtyOrdered).sub(D(it.qtyReceived));
          const qtyToUse = remainingQty.gt(0)
            ? remainingQty.toFixed(2)
            : D(it.qtyOrdered).toFixed(2);
          return {
            productId: it.productId,
            packagingUnitId: it.packagingUnitId,
            qty: qtyToUse,
            baseValue: D(it.estimatedUnitPrice).gt(0)
              ? it.estimatedUnitPrice
              : prod && prod.units.find((u) => u.id === it.packagingUnitId)
                ? pricePerPackage(
                    prod.priceBuyRef,
                    prod.units.find((u) => u.id === it.packagingUnitId)!,
                  ).toFixed(2)
                : "0",
            discountType: DiscountType.PERCENT,
            discountPercentage: "0",
            discountValue: "0",
            taxId: prod?.taxId ?? null,
            batchCode: "",
            expireDate: addDaysToIso(todayStr, 730),
          };
        })
      : firstProduct
        ? [
            {
              productId: firstProduct.id,
              packagingUnitId: firstUnit?.id ?? "",
              qty: "1",
              baseValue: defaultBaseValue,
              discountType: DiscountType.PERCENT,
              discountPercentage: "0",
              discountValue: "0",
              taxId: firstProduct.taxId ?? null,
              batchCode: "",
              expireDate: addDaysToIso(todayStr, 730),
            },
          ]
        : [];

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<PurchaseInvoiceFormValues>({
    resolver: zodResolver(purchaseInvoiceInput),
    defaultValues: {
      supplierId: initialSupplierId,
      warehouseId: defaultWarehouseId,
      invoiceCode: "",
      extInvoiceCode: "",
      poCode: initialPo?.poCode ?? "",
      purchaseOrderId: initialPo?.id ?? null,
      status: PurchaseInvoiceStatus.POSTED,
      invoiceImagesSrc: [],
      invoiceDate: todayStr,
      suppliedAt: todayStr,
      paymentMethod: PaymentMethod.KREDIT,
      paymentDayTerm: initialSupplier?.creditPaymentDueInDays ?? 30,
      paymentDueDate: addDaysToIso(
        todayStr,
        initialSupplier?.creditPaymentDueInDays ?? 30,
      ),
      taxType: TaxType.TAX_INCLUDED,
      enablePkpCalculation: false,
      discountType: DiscountType.PERCENT,
      discountPercentage: "0",
      discountValue: "0",
      additionalCostValue: "0",
      cashbackValue: "0",
      notes: initialPo?.notes ?? "",
      ignoreClosedSessionId: false,
      items: initialItems,
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items",
  });

  const watchedItems = useWatch({ control, name: "items" }) ?? [];
  const watchedTaxType = useWatch({ control, name: "taxType" }) ?? TaxType.TAX_INCLUDED;
  const watchedPkp = useWatch({ control, name: "enablePkpCalculation" }) ?? false;
  const watchedPaymentMethod =
    useWatch({ control, name: "paymentMethod" }) ?? PaymentMethod.KREDIT;
  const watchedInvoiceDate = useWatch({ control, name: "invoiceDate" }) ?? todayStr;
  const watchedTerm = useWatch({ control, name: "paymentDayTerm" }) ?? 0;
  const watchedDiscType =
    useWatch({ control, name: "discountType" }) ?? DiscountType.PERCENT;
  const watchedDiscPct = useWatch({ control, name: "discountPercentage" }) ?? "0";
  const watchedDiscVal = useWatch({ control, name: "discountValue" }) ?? "0";
  const watchedAddCost = useWatch({ control, name: "additionalCostValue" }) ?? "0";
  const watchedCashback = useWatch({ control, name: "cashbackValue" }) ?? "0";
  const watchedImages = useWatch({ control, name: "invoiceImagesSrc" }) ?? [];

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (watchedImages.length >= 5) {
      setServerError("Maksimal 5 foto faktur yang dapat dilampirkan.");
      return;
    }
    setUploadingImage(true);
    setServerError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads/invoice-image", {
        method: "POST",
        body: fd,
      });
      const json = (await res.json()) as {
        data?: { url: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setServerError(json.error?.message ?? "Gagal mengunggah foto faktur.");
        return;
      }
      setValue("invoiceImagesSrc", [...watchedImages, json.data.url]);
    } catch {
      setServerError("Gagal mengunggah foto faktur.");
    } finally {
      setUploadingImage(false);
    }
  }

  const productMap = new Map(lookups.products.map((p) => [p.id, p]));
  const taxMap = new Map(lookups.taxes.map((t) => [t.id, t]));
  const supplierMap = new Map(lookups.suppliers.map((s) => [s.id, s]));

  function computeRowPreview(item: (typeof watchedItems)[number] | undefined) {
    if (!item) {
      return {
        baseQtyStr: "-",
        cogsStr: "-",
        taxStr: "Rp 0",
        subtotalDec: D(0),
        defaultLabel: "Unit",
      };
    }
    const product = productMap.get(item.productId);
    const unit = product?.units.find((u) => u.id === item.packagingUnitId);
    const defaultUnit = product?.units.find((u) => u.isDefault);
    if (!product || !unit || !defaultUnit) {
      return {
        baseQtyStr: "-",
        cogsStr: "-",
        taxStr: "Rp 0",
        subtotalDec: D(0),
        defaultLabel: "Unit",
      };
    }

    try {
      const qty = D(item.qty || "0");
      if (qty.lte(0)) {
        return {
          baseQtyStr: "0",
          cogsStr: "-",
          taxStr: "Rp 0",
          subtotalDec: D(0),
          defaultLabel: defaultUnit.label,
        };
      }
      const baseQty = roundQty(toBaseQty(qty, unit));
      const baseValue = roundMoney(D(item.baseValue || "0"));
      const gross = roundMoney(baseValue.mul(qty));
      const disc = applyDiscount(gross, {
        type: item.discountType ?? DiscountType.PERCENT,
        percentage: item.discountPercentage ?? "0",
        value: item.discountValue ?? "0",
      });
      const netUnit = disc.net.div(qty);
      const taxObj = item.taxId ? taxMap.get(item.taxId) : null;
      const pct =
        watchedTaxType !== TaxType.NO_TAX && taxObj ? D(taxObj.percentage) : D(0);
      const taxCalc = purchaseLineTax(netUnit, qty, pct, watchedTaxType);

      const subtotalDec =
        watchedTaxType === TaxType.TAX_EXCLUDED
          ? roundMoney(taxCalc.dpp.add(taxCalc.lineTaxValue))
          : roundMoney(disc.net);

      const cogsPool = watchedPkp ? taxCalc.dpp : subtotalDec;
      const cogsPerBase = roundQty(cogsPool.div(baseQty));

      return {
        baseQtyStr: `${formatIndonesianNumber(baseQty.toFixed(4), 2)} ${defaultUnit.label}`,
        cogsStr: formatRupiah(cogsPerBase.toFixed(2)),
        taxStr: formatRupiah(taxCalc.lineTaxValue.toFixed(2)),
        subtotalDec,
        defaultLabel: defaultUnit.label,
      };
    } catch {
      return {
        baseQtyStr: "-",
        cogsStr: "-",
        taxStr: "Rp 0",
        subtotalDec: D(0),
        defaultLabel: defaultUnit.label,
      };
    }
  }

  const rowPreviews = watchedItems.map((item) => computeRowPreview(item));
  const productTotal = rowPreviews.reduce(
    (acc, preview) => roundMoney(acc.add(preview.subtotalDec)),
    D(0),
  );

  let grandTotal = productTotal;
  let headerDiscountAmount = D(0);
  try {
    const hd = applyDiscount(productTotal, {
      type: watchedDiscType,
      percentage: watchedDiscPct || "0",
      value: watchedDiscVal || "0",
    });
    headerDiscountAmount = hd.discount;
    grandTotal = roundMoney(
      hd.net.add(D(watchedAddCost || "0")).sub(D(watchedCashback || "0")),
    );
  } catch {
    grandTotal = productTotal;
  }

  async function onSubmit(values: PurchaseInvoiceFormValues) {
    setSubmitting(true);
    setServerError(null);
    try {
      const res = await fetch("/api/purchasing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const json = (await res.json()) as {
        data?: PurchaseInvoiceDetail;
        error?: {
          message: string;
          fieldErrors?: Record<string, string[]>;
        };
      };

      if (!res.ok) {
        if (json.error?.fieldErrors) {
          for (const [path, messages] of Object.entries(json.error.fieldErrors)) {
            if (messages[0]) {
              setError(path as FieldPath<PurchaseInvoiceFormValues>, {
                message: messages[0],
              });
            }
          }
        }
        setServerError(json.error?.message ?? "Gagal menyimpan faktur pembelian.");
        return;
      }

      if (json.data) {
        router.push(`/pembelian/${json.data.id}`);
      } else {
        router.push("/pembelian");
      }
      router.refresh();
    } catch {
      setServerError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  if (lookups.suppliers.length === 0 || lookups.products.length === 0) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-xs text-amber-900">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div className="space-y-2">
            <p className="font-semibold">
              Data Master Supplier atau Produk Belum Lengkap
            </p>
            <p>
              Untuk mencatat faktur pembelian, pastikan minimal terdapat 1
              Supplier/PBF dan 1 Produk aktif.
            </p>
            <div className="flex flex-wrap gap-2">
              {lookups.suppliers.length === 0 && (
                <Link
                  href="/master/kontak/baru?tab=supplier"
                  className="inline-flex h-8 items-center rounded-lg bg-primary shadow-xs transition-colors px-3 font-semibold text-white hover:bg-primary-hover"
                >
                  + Tambah Supplier / PBF
                </Link>
              )}
              {lookups.products.length === 0 && (
                <Link
                  href="/master/produk/baru"
                  className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white shadow-2xs transition-colors px-3 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  + Tambah Produk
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

      {/* Seksi 1: Header Faktur */}
      <section className="erp-card p-4">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">
          1. Informasi Faktur & Supplier
        </h2>
        <div className="grid gap-3 md:grid-cols-4">
          <Field
            label="Supplier / PBF"
            required
            error={errors.supplierId?.message}
            className="md:col-span-2"
          >
            <Select
              {...register("supplierId", {
                onChange: (e) => {
                  const sup = supplierMap.get(e.target.value);
                  if (sup && watchedPaymentMethod === PaymentMethod.KREDIT) {
                    setValue("paymentDayTerm", sup.creditPaymentDueInDays);
                    setValue(
                      "paymentDueDate",
                      addDaysToIso(
                        watchedInvoiceDate,
                        sup.creditPaymentDueInDays,
                      ),
                    );
                  }
                },
              })}
            >
              {lookups.suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.pbfCode ? ` (${s.pbfCode})` : ""} · TOP {s.creditPaymentDueInDays}h
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label="Gudang Penerima"
            required
            error={errors.warehouseId?.message}
          >
            <Select {...register("warehouseId")}>
              {lookups.warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label="No. Faktur Supplier"
            required
            error={errors.invoiceCode?.message}
          >
            <Input
              placeholder="Mis. INV-2026-001"
              className="font-mono"
              {...register("invoiceCode")}
            />
          </Field>

          <Field label="No. Purchase Order (PO)" error={errors.poCode?.message}>
            <Input
              placeholder="Opsional (apt/001/...)"
              className="font-mono"
              {...register("poCode")}
            />
          </Field>

          <Field
            label="Tanggal Faktur"
            required
            error={errors.invoiceDate?.message}
          >
            <Input
              type="date"
              {...register("invoiceDate", {
                onChange: (e) => {
                  if (watchedPaymentMethod === PaymentMethod.KREDIT) {
                    setValue(
                      "paymentDueDate",
                      addDaysToIso(e.target.value, Number(watchedTerm || 0)),
                    );
                  } else {
                    setValue("paymentDueDate", e.target.value);
                  }
                },
              })}
            />
          </Field>

          <Field
            label="Tanggal Barang Diterima"
            required
            error={errors.suppliedAt?.message}
          >
            <Input type="date" {...register("suppliedAt")} />
          </Field>

          <Field label="Mode Pajak Faktur" error={errors.taxType?.message}>
            <Select {...register("taxType")}>
              <option value={TaxType.TAX_INCLUDED}>Harga Termasuk Pajak</option>
              <option value={TaxType.TAX_EXCLUDED}>Harga Belum Termasuk Pajak</option>
              <option value={TaxType.NO_TAX}>Tanpa Pajak</option>
            </Select>
          </Field>

          <Field label="Metode Pembayaran" error={errors.paymentMethod?.message}>
            <Select
              {...register("paymentMethod", {
                onChange: (e) => {
                  const nextPm = e.target.value as PaymentMethod;
                  if (nextPm !== PaymentMethod.KREDIT) {
                    setValue("paymentDayTerm", 0);
                    setValue("paymentDueDate", watchedInvoiceDate);
                  }
                },
              })}
            >
              <option value={PaymentMethod.KREDIT}>Kredit (TOP)</option>
              <option value={PaymentMethod.TUNAI}>Tunai</option>
              <option value={PaymentMethod.TRANSFER}>Transfer Bank</option>
              <option value={PaymentMethod.QRIS}>QRIS</option>
              <option value={PaymentMethod.DEBIT}>Kartu Debit</option>
            </Select>
          </Field>

          <Field
            label="Termin Kredit (Hari)"
            error={errors.paymentDayTerm?.message}
          >
            <Input
              type="number"
              min={0}
              disabled={watchedPaymentMethod !== PaymentMethod.KREDIT}
              className="text-right tabular-nums"
              {...register("paymentDayTerm", {
                valueAsNumber: true,
                onChange: (e) => {
                  const days = parseInt(e.target.value || "0", 10);
                  if (!Number.isNaN(days) && days >= 0) {
                    setValue(
                      "paymentDueDate",
                      addDaysToIso(watchedInvoiceDate, days),
                    );
                  }
                },
              })}
            />
          </Field>

          <Field label="Jatuh Tempo" error={errors.paymentDueDate?.message}>
            <Input
              type="date"
              disabled={watchedPaymentMethod !== PaymentMethod.KREDIT}
              {...register("paymentDueDate")}
            />
          </Field>

          <div className="flex items-end pb-1">
            <Controller
              control={control}
              name="enablePkpCalculation"
              render={({ field }) => (
                <Checkbox
                  label="Faktur Pajak PKP (PPN Masukan tidak masuk HPP)"
                  checked={field.value}
                  onChange={(e) => field.onChange(e.target.checked)}
                />
              )}
            />
          </div>
        </div>
      </section>

      {/* Seksi 2: Daftar Item Pembelian */}
      <section className="erp-card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              2. Item Produk, Batch & Tanggal Kedaluwarsa
            </h2>
            <p className="text-xs text-slate-500">
              Setiap baris menciptakan 1 lot stok (FEFO), mutasi PURCHASE_IN, dan memperbarui harga beli acuan.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              if (!firstProduct) return;
              append({
                productId: firstProduct.id,
                packagingUnitId: firstUnit?.id ?? "",
                qty: "1",
                baseValue: defaultBaseValue,
                discountType: DiscountType.PERCENT,
                discountPercentage: "0",
                discountValue: "0",
                taxId: firstProduct.taxId ?? null,
                batchCode: "",
                expireDate: addDaysToIso(todayStr, 730),
              });
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Baris Produk
          </Button>
        </div>

        <div className="overflow-x-auto rounded-md border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="border-b border-slate-200/80 bg-white text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-2 py-2">Produk</th>
                <th className="px-2 py-2">Satuan Beli</th>
                <th className="px-2 py-2 text-right">Qty</th>
                <th className="px-2 py-2 text-right">Harga Beli / Unit</th>
                <th className="px-2 py-2">Diskon</th>
                <th className="px-2 py-2">Pajak</th>
                <th className="px-2 py-2">No. Batch</th>
                <th className="px-2 py-2">Tanggal ED</th>
                <th className="px-2 py-2 text-right">Hasil Konversi & Subtotal</th>
                <th className="px-2 py-2 text-right">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {fields.map((field, index) => {
                const current = watchedItems[index];
                const product = productMap.get(current?.productId ?? "");
                const units = product?.units ?? [];
                const preview = rowPreviews[index];
                const rowErr = Array.isArray(errors.items)
                  ? errors.items[index]
                  : undefined;

                return (
                  <tr key={field.id} className="align-top">
                    <td className="min-w-[190px] px-2 py-2">
                      <Select
                        {...register(`items.${index}.productId`, {
                          onChange: (e) => {
                            const nextProd = productMap.get(e.target.value);
                            if (nextProd) {
                              const nextUnit =
                                nextProd.units.find((u) => !u.isDefault) ??
                                nextProd.units[0];
                              setValue(
                                `items.${index}.packagingUnitId`,
                                nextUnit?.id ?? "",
                              );
                              setValue(
                                `items.${index}.taxId`,
                                nextProd.taxId ?? null,
                              );
                              if (nextUnit) {
                                setValue(
                                  `items.${index}.baseValue`,
                                  pricePerPackage(
                                    nextProd.priceBuyRef,
                                    nextUnit,
                                  ).toFixed(2),
                                );
                              }
                            }
                          },
                        })}
                      >
                        {lookups.products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                            {p.sku ? ` (${p.sku})` : ""}
                          </option>
                        ))}
                      </Select>
                    </td>

                    <td className="min-w-[125px] px-2 py-2">
                      <Select
                        {...register(`items.${index}.packagingUnitId`, {
                          onChange: (e) => {
                            const nextUnit = units.find(
                              (u) => u.id === e.target.value,
                            );
                            if (product && nextUnit) {
                              setValue(
                                `items.${index}.baseValue`,
                                pricePerPackage(
                                  product.priceBuyRef,
                                  nextUnit,
                                ).toFixed(2),
                              );
                            }
                          },
                        })}
                      >
                        {units.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.label}
                          </option>
                        ))}
                      </Select>
                    </td>

                    <td className="w-24 px-2 py-2">
                      <Controller
                        control={control}
                        name={`items.${index}.qty`}
                        render={({ field: f }) => (
                          <DecimalInput
                            dp={4}
                            value={f.value ?? "1"}
                            onChange={f.onChange}
                          />
                        )}
                      />
                      {rowErr?.qty?.message && (
                        <p className="mt-1 text-[11px] text-rose-600">
                          {rowErr.qty.message}
                        </p>
                      )}
                    </td>

                    <td className="min-w-[135px] px-2 py-2">
                      <Controller
                        control={control}
                        name={`items.${index}.baseValue`}
                        render={({ field: f }) => (
                          <MoneyInput
                            value={f.value ?? "0"}
                            onChange={f.onChange}
                          />
                        )}
                      />
                      {rowErr?.baseValue?.message && (
                        <p className="mt-1 text-[11px] text-rose-600">
                          {rowErr.baseValue.message}
                        </p>
                      )}
                    </td>

                    <td className="min-w-[140px] px-2 py-2">
                      <div className="flex items-center gap-1">
                        <Select
                          className="w-16 px-1.5"
                          {...register(`items.${index}.discountType`)}
                        >
                          <option value={DiscountType.PERCENT}>%</option>
                          <option value={DiscountType.FIXED}>Rp</option>
                        </Select>
                        {current?.discountType === DiscountType.FIXED ? (
                          <Controller
                            control={control}
                            name={`items.${index}.discountValue`}
                            render={({ field: f }) => (
                              <MoneyInput
                                value={f.value ?? "0"}
                                onChange={f.onChange}
                              />
                            )}
                          />
                        ) : (
                          <Controller
                            control={control}
                            name={`items.${index}.discountPercentage`}
                            render={({ field: f }) => (
                              <DecimalInput
                                dp={2}
                                value={f.value ?? "0"}
                                onChange={f.onChange}
                              />
                            )}
                          />
                        )}
                      </div>
                    </td>

                    <td className="min-w-[125px] px-2 py-2">
                      <Controller
                        control={control}
                        name={`items.${index}.taxId`}
                        render={({ field: f }) => (
                          <Select
                            disabled={watchedTaxType === TaxType.NO_TAX}
                            value={f.value ?? ""}
                            onChange={(e) =>
                              f.onChange(
                                e.target.value === "" ? null : e.target.value,
                              )
                            }
                          >
                            <option value="">Tanpa Pajak</option>
                            {lookups.taxes.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.label}
                              </option>
                            ))}
                          </Select>
                        )}
                      />
                    </td>

                    <td className="min-w-[115px] px-2 py-2">
                      <Input
                        placeholder="BATCH-001"
                        className="font-mono"
                        {...register(`items.${index}.batchCode`)}
                      />
                      {rowErr?.batchCode?.message && (
                        <p className="mt-1 text-[11px] text-rose-600">
                          {rowErr.batchCode.message}
                        </p>
                      )}
                    </td>

                    <td className="min-w-[130px] px-2 py-2">
                      <Input
                        type="date"
                        {...register(`items.${index}.expireDate`)}
                      />
                      {rowErr?.expireDate?.message && (
                        <p className="mt-1 text-[11px] text-rose-600">
                          {rowErr.expireDate.message}
                        </p>
                      )}
                    </td>

                    <td className="min-w-[165px] px-2 py-2 text-right tabular-nums">
                      <div className="font-semibold text-slate-900">
                        {formatRupiah(preview?.subtotalDec.toFixed(2) ?? "0")}
                      </div>
                      <div className="text-[11px] text-primary">
                        +{preview?.baseQtyStr} (HPP {preview?.cogsStr})
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Pajak: {preview?.taxStr}
                      </div>
                    </td>

                    <td className="px-2 py-2 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={fields.length <= 1}
                        onClick={() => remove(index)}
                        aria-label="Hapus baris"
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
      </section>

      {/* Seksi 3: Diskon Faktur, Biaya Tambahan & Ringkasan */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="erp-card p-4 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">
            3. Penyesuaian Faktur & Catatan
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Tipe Diskon Faktur">
              <Select {...register("discountType")}>
                <option value={DiscountType.PERCENT}>Persentase (%)</option>
                <option value={DiscountType.FIXED}>Nominal (Rp)</option>
              </Select>
            </Field>

            {watchedDiscType === DiscountType.PERCENT ? (
              <Field
                label="Diskon Faktur (%)"
                error={errors.discountPercentage?.message}
              >
                <Controller
                  control={control}
                  name="discountPercentage"
                  render={({ field }) => (
                    <DecimalInput
                      dp={2}
                      value={field.value ?? "0"}
                      onChange={field.onChange}
                    />
                  )}
                />
              </Field>
            ) : (
              <Field
                label="Diskon Faktur (Rp)"
                error={errors.discountValue?.message}
              >
                <Controller
                  control={control}
                  name="discountValue"
                  render={({ field }) => (
                    <MoneyInput
                      value={field.value ?? "0"}
                      onChange={field.onChange}
                    />
                  )}
                />
              </Field>
            )}

            <Field
              label="Biaya Tambahan (Ongkir/Materai)"
              error={errors.additionalCostValue?.message}
            >
              <Controller
                control={control}
                name="additionalCostValue"
                render={({ field }) => (
                  <MoneyInput value={field.value ?? "0"} onChange={field.onChange} />
                )}
              />
            </Field>

            <Field label="Cashback" error={errors.cashbackValue?.message}>
              <Controller
                control={control}
                name="cashbackValue"
                render={({ field }) => (
                  <MoneyInput value={field.value ?? "0"} onChange={field.onChange} />
                )}
              />
            </Field>
          </div>

          <Field label="Catatan Faktur" error={errors.notes?.message}>
            <Textarea rows={2} {...register("notes")} />
          </Field>

          <div className="space-y-2 border-t border-slate-100 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700">
                Lampiran Foto Faktur ({watchedImages.length}/5)
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50">
                <ImagePlus className="h-3.5 w-3.5 text-primary" />
                {uploadingImage ? "Mengunggah..." : "Unggah Foto"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageUpload}
                  disabled={uploadingImage || watchedImages.length >= 5}
                  className="sr-only"
                />
              </label>
            </div>
            {watchedImages.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {watchedImages.map((src, idx) => (
                  <div
                    key={src}
                    className="relative h-16 w-16 overflow-hidden rounded-md border border-slate-200 bg-slate-50"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`Faktur ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setValue(
                          "invoiceImagesSrc",
                          watchedImages.filter((_, i) => i !== idx),
                        )
                      }
                      aria-label="Hapus foto"
                      className="absolute right-0.5 top-0.5 rounded-full bg-slate-900/70 p-0.5 text-white hover:bg-slate-900"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col justify-between erp-card p-4">
          <div className="space-y-2 text-xs">
            <h2 className="text-sm font-semibold text-slate-900">
              Ringkasan Total Faktur
            </h2>
            <div className="flex justify-between text-slate-600">
              <span>Total Produk</span>
              <span className="font-medium tabular-nums text-slate-900">
                {formatRupiah(productTotal.toFixed(2))}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Diskon Faktur</span>
              <span className="tabular-nums text-rose-700">
                - {formatRupiah(headerDiscountAmount.toFixed(2))}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Biaya Tambahan</span>
              <span className="tabular-nums">
                + {formatRupiah(watchedAddCost || "0")}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Cashback</span>
              <span className="tabular-nums text-rose-700">
                - {formatRupiah(watchedCashback || "0")}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
              <span>Grand Total</span>
              <span className="tabular-nums text-primary">
                {formatRupiah(grandTotal.toFixed(2))}
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => router.push("/pembelian")}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={() => {
                setValue("status", PurchaseInvoiceStatus.DRAFT);
                void handleSubmit(onSubmit)();
              }}
            >
              {submitting ? "Memproses..." : "Simpan sebagai Draft"}
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              onClick={() => setValue("status", PurchaseInvoiceStatus.POSTED)}
            >
              {submitting ? "Memproses Faktur..." : "Simpan & Terima Stok"}
            </Button>
          </div>
        </div>
      </section>
    </form>
  );
}
