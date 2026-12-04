"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  DiscountType,
  PaymentMethod,
  PurchaseInvoiceStatus,
  TaxType,
} from "@prisma/client";
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  ImagePlus,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Controller,
  type FieldPath,
  useFieldArray,
  useForm,
  useWatch,
} from "react-hook-form";
import { Badge } from "@/components/ui/badge";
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
  PurchaseOrderListItem,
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
  openOrders = [],
}: {
  lookups: PurchaseFormLookups;
  todayStr: string;
  initialPo?: PurchaseOrderDetail | null;
  openOrders?: PurchaseOrderListItem[];
}) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [quickProductSearch, setQuickProductSearch] = useState("");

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
  const watchedTaxType =
    useWatch({ control, name: "taxType" }) ?? TaxType.TAX_INCLUDED;
  const watchedPkp =
    useWatch({ control, name: "enablePkpCalculation" }) ?? false;
  const watchedPaymentMethod =
    useWatch({ control, name: "paymentMethod" }) ?? PaymentMethod.KREDIT;
  const watchedInvoiceDate =
    useWatch({ control, name: "invoiceDate" }) ?? todayStr;
  const watchedTerm = useWatch({ control, name: "paymentDayTerm" }) ?? 0;
  const watchedDiscType =
    useWatch({ control, name: "discountType" }) ?? DiscountType.PERCENT;
  const watchedDiscPct =
    useWatch({ control, name: "discountPercentage" }) ?? "0";
  const watchedDiscVal = useWatch({ control, name: "discountValue" }) ?? "0";
  const watchedAddCost =
    useWatch({ control, name: "additionalCostValue" }) ?? "0";
  const watchedCashback = useWatch({ control, name: "cashbackValue" }) ?? "0";
  const watchedImages = useWatch({ control, name: "invoiceImagesSrc" }) ?? [];

  const quickSearchMatches = useMemo(() => {
    const q = quickProductSearch.trim().toLowerCase();
    if (!q) return [];
    return lookups.products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.sku?.toLowerCase().includes(q) ?? false) ||
          (p.barcode?.toLowerCase().includes(q) ?? false),
      )
      .slice(0, 6);
  }, [lookups.products, quickProductSearch]);

  function appendProductById(prodId: string) {
    const prod = lookups.products.find((p) => p.id === prodId);
    if (!prod) return;
    const unit = prod.units.find((u) => !u.isDefault) ?? prod.units[0];
    append({
      productId: prod.id,
      packagingUnitId: unit?.id ?? "",
      qty: "1",
      baseValue: unit
        ? pricePerPackage(prod.priceBuyRef, unit).toFixed(2)
        : "0",
      discountType: DiscountType.PERCENT,
      discountPercentage: "0",
      discountValue: "0",
      taxId: prod.taxId ?? null,
      batchCode: "",
      expireDate: addDaysToIso(todayStr, 730),
    });
    setQuickProductSearch("");
  }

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
        watchedTaxType !== TaxType.NO_TAX && taxObj
          ? D(taxObj.percentage)
          : D(0);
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
          for (const [path, messages] of Object.entries(
            json.error.fieldErrors,
          )) {
            if (messages[0]) {
              setError(path as FieldPath<PurchaseInvoiceFormValues>, {
                message: messages[0],
              });
            }
          }
        }
        setServerError(
          json.error?.message ?? "Gagal menyimpan faktur pembelian.",
        );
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
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-xs text-amber-900">
        <div className="flex items-start gap-2.5">
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
            aria-hidden="true"
          />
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
                  className="inline-flex h-8 items-center rounded-lg bg-primary px-3 font-semibold text-[#fdfcfa] transition-colors hover:bg-primary-hover"
                >
                  + Tambah Supplier / PBF
                </Link>
              )}
              {lookups.products.length === 0 && (
                <Link
                  href="/master/produk/baru"
                  className="inline-flex h-8 items-center rounded-lg border border-border-strong bg-surface px-3 font-semibold text-foreground transition-colors hover:bg-muted"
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
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {serverError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {serverError}
        </div>
      )}

      {/* Banner PO Quick-Link */}
      {initialPo ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-950">
          <div className="flex items-center gap-2">
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>
              Memuat item dari Surat Pesanan{" "}
              <span className="font-mono font-bold">{initialPo.poCode}</span> ·{" "}
              <strong>{initialPo.supplierName}</strong>
            </span>
          </div>
          <Link
            href="/pembelian/baru"
            className="rounded-lg border border-primary-border bg-primary-soft px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary hover:text-[#fdfcfa]"
          >
            Lepas PO
          </Link>
        </div>
      ) : openOrders.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] px-4 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground-secondary">
            <FileCheck2
              className="h-4 w-4 text-primary"
              aria-hidden="true"
            />
            Ada{" "}
            <strong className="tabular-nums text-foreground">
              {openOrders.length} Surat Pesanan (PO)
            </strong>{" "}
            siap diterima:
          </span>
          <Select
            aria-label="Muat item dari Surat Pesanan terbuka"
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) {
                router.push(`/pembelian/baru?poId=${e.target.value}`);
              }
            }}
            className="h-8 w-72 bg-surface text-xs"
          >
            <option value="">-- Pilih PO untuk isi otomatis --</option>
            {openOrders.map((po) => (
              <option key={po.id} value={po.id}>
                {po.poCode} · {po.supplierName} ({po.itemCount} item)
              </option>
            ))}
          </Select>
        </div>
      ) : null}

      {/* Seksi Header Faktur */}
      <section className="rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] p-4">
        <h2 className="mb-3 text-sm font-bold text-foreground">
          Informasi Faktur &amp; Supplier PBF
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
                  {s.pbfCode ? ` (${s.pbfCode})` : ""} · TOP{" "}
                  {s.creditPaymentDueInDays}h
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
              <option value={TaxType.TAX_EXCLUDED}>
                Harga Belum Termasuk Pajak
              </option>
              <option value={TaxType.NO_TAX}>Tanpa Pajak</option>
            </Select>
          </Field>

          <Field
            label="Metode Pembayaran"
            error={errors.paymentMethod?.message}
          >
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
                  label="Faktur Pajak PKP (PPN tidak masuk HPP)"
                  checked={field.value}
                  onChange={(e) => field.onChange(e.target.checked)}
                />
              )}
            />
          </div>
        </div>
      </section>

      {/* Seksi Daftar Item 2-Baris Bebas Scroll Horizontal */}
      <section className="space-y-3 rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-foreground">
              Daftar Obat, Batch &amp; Tanggal Kedaluwarsa ({fields.length} baris)
            </h2>
            <p className="text-xs text-muted-foreground">
              Setiap baris membentuk 1 lot stok FEFO, mutasi PURCHASE_IN, dan memperbarui HNA acuan.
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
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Tambah Baris Kosong
          </Button>
        </div>

        {/* Quick Search-to-Add Obat */}
        <div className="relative">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-quiet"
              aria-hidden="true"
            />
            <Input
              value={quickProductSearch}
              onChange={(e) => setQuickProductSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && quickSearchMatches.length > 0) {
                  e.preventDefault();
                  appendProductById(quickSearchMatches[0].id);
                }
              }}
              placeholder="Cari & tambahkan cepat nama obat, SKU, atau scan barcode (tekan Enter)..."
              className="bg-surface-subtle pl-9"
            />
          </div>
          {quickSearchMatches.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5 rounded-lg border border-border bg-surface-subtle p-2">
              {quickSearchMatches.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => appendProductById(m.id)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-xs font-semibold text-foreground hover:border-primary hover:bg-primary-soft"
                >
                  <Plus className="h-3 w-3 text-primary" aria-hidden="true" />
                  <span>{m.name}</span>
                  {m.sku && (
                    <span className="font-mono text-[10px] text-quiet">
                      {m.sku}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2.5">
          {fields.map((field, index) => {
            const current = watchedItems[index];
            const product = productMap.get(current?.productId ?? "");
            const units = product?.units ?? [];
            const selectedUnit = units.find(
              (u) => u.id === current?.packagingUnitId,
            );
            const preview = rowPreviews[index];
            const rowErr = Array.isArray(errors.items)
              ? errors.items[index]
              : undefined;
            const isBatchEmpty = !(current?.batchCode ?? "").trim();

            return (
              <div
                key={field.id}
                className="space-y-2.5 rounded-xl border border-border bg-surface-subtle p-3"
              >
                {/* Baris 1: Produk, Satuan, Qty, Harga Beli, Preview */}
                <div className="grid gap-2.5 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <label className="mb-1 flex items-center justify-between text-[11px] font-semibold text-foreground-secondary">
                      <span>Item #{index + 1} · Produk</span>
                      {product && (
                        <span className="font-normal tabular-nums text-quiet">
                          HNA Ref: {formatRupiah(product.priceBuyRef)}
                        </span>
                      )}
                    </label>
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
                      className="bg-surface"
                    >
                      {lookups.products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                          {p.sku ? ` (${p.sku})` : ""}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-foreground-secondary">
                      Satuan Beli
                    </label>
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
                      className="bg-surface"
                    >
                      {units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.label}
                        </option>
                      ))}
                    </Select>
                    {selectedUnit && !selectedUnit.isDefault && (
                      <p className="mt-0.5 text-[10px] tabular-nums text-quiet">
                        1 {selectedUnit.label} ={" "}
                        {D(selectedUnit.dividend)
                          .div(D(selectedUnit.divisor))
                          .toDecimalPlaces(2)
                          .toString()}{" "}
                        {preview?.defaultLabel}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-1">
                    <label className="mb-1 block text-[11px] font-semibold text-foreground-secondary">
                      Qty
                    </label>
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
                      <p className="mt-0.5 text-[10px] text-rose-600">
                        {rowErr.qty.message}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-foreground-secondary">
                      Harga Beli / Unit
                    </label>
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
                      <p className="mt-0.5 text-[10px] text-rose-600">
                        {rowErr.baseValue.message}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col justify-center rounded-lg border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] px-2.5 py-1.5 text-right tabular-nums sm:col-span-2">
                    <div className="text-xs font-bold text-foreground">
                      {formatRupiah(preview?.subtotalDec.toFixed(2) ?? "0")}
                    </div>
                    <div className="text-[11px] font-medium text-primary">
                      +{preview?.baseQtyStr} (HPP {preview?.cogsStr})
                    </div>
                    <div className="text-[10px] text-quiet">
                      Pajak: {preview?.taxStr}
                    </div>
                  </div>
                </div>

                {/* Baris 2: Batch, ED + Preset, Diskon, Pajak, Hapus */}
                <div className="grid items-end gap-2.5 border-t border-border pt-2 sm:grid-cols-12">
                  <div className="sm:col-span-3">
                    <label className="mb-1 flex items-center justify-between text-[11px] font-semibold text-foreground-secondary">
                      <span>No. Batch PBF</span>
                      {isBatchEmpty && (
                        <Badge tone="amber">Wajib</Badge>
                      )}
                    </label>
                    <Input
                      placeholder="Mis. PCM-2612-A"
                      className={`font-mono ${
                        isBatchEmpty
                          ? "border-amber-400 bg-amber-50/40"
                          : "bg-surface"
                      }`}
                      {...register(`items.${index}.batchCode`)}
                    />
                    {rowErr?.batchCode?.message && (
                      <p className="mt-0.5 text-[10px] text-rose-600">
                        {rowErr.batchCode.message}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-4">
                    <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-foreground-secondary">
                      <span>Tanggal ED</span>
                      <div className="flex items-center gap-1">
                        {[
                          { label: "+1t", days: 365 },
                          { label: "+2t", days: 730 },
                          { label: "+3t", days: 1095 },
                        ].map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() =>
                              setValue(
                                `items.${index}.expireDate`,
                                addDaysToIso(todayStr, preset.days),
                              )
                            }
                            className="cursor-pointer rounded border border-border-strong bg-surface px-1.5 py-0 text-[10px] font-semibold text-foreground-secondary hover:border-primary hover:text-primary"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <Input
                      type="date"
                      className="bg-surface"
                      {...register(`items.${index}.expireDate`)}
                    />
                    {rowErr?.expireDate?.message && (
                      <p className="mt-0.5 text-[10px] text-rose-600">
                        {rowErr.expireDate.message}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-foreground-secondary">
                      Diskon Baris
                    </label>
                    <div className="flex items-center gap-1">
                      <Select
                        aria-label={`Tipe diskon baris ${index + 1}`}
                        className="w-[68px] shrink-0 bg-surface pl-2 pr-7 bg-[right_0.45rem_center]"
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
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-foreground-secondary">
                      Pajak
                    </label>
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
                          className="bg-surface"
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
                  </div>

                  <div className="flex justify-end sm:col-span-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={fields.length <= 1}
                      onClick={() => remove(index)}
                      aria-label={`Hapus baris ${index + 1}`}
                    >
                      <Trash2
                        className="h-4 w-4 text-rose-600"
                        aria-hidden="true"
                      />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Seksi Penyesuaian & Settlement Slab */}
      <section className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] p-4 lg:col-span-7">
          <h2 className="text-sm font-bold text-foreground">
            Penyesuaian Faktur &amp; Lampiran Foto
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

          <div className="space-y-2 border-t border-border pt-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-foreground-secondary">
                Lampiran Foto Faktur ({watchedImages.length}/5)
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-muted">
                <ImagePlus className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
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
                    className="relative h-16 w-16 overflow-hidden rounded-lg border border-border bg-muted"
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
                      className="absolute right-0.5 top-0.5 rounded-full bg-slab/80 p-0.5 text-[#fdfcfa] hover:bg-slab"
                    >
                      <X className="h-2.5 w-2.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* High-Contrast Dark Terminal Settlement Slab */}
        <div className="flex flex-col justify-between rounded-xl bg-slab p-4 text-slab-ink shadow-[0_8px_24px_-12px_rgba(24,25,29,0.35)] lg:col-span-5">
          <div className="space-y-2.5 text-xs">
            <h2 className="text-sm font-bold text-[#fdfcfa]">
              Ringkasan Total Faktur
            </h2>
            <div className="flex justify-between text-slab-muted">
              <span>Total Produk ({fields.length} baris)</span>
              <span className="font-semibold tabular-nums text-[#fdfcfa]">
                {formatRupiah(productTotal.toFixed(2))}
              </span>
            </div>
            <div className="flex justify-between text-slab-muted">
              <span>Diskon Faktur</span>
              <span className="tabular-nums text-rose-300">
                - {formatRupiah(headerDiscountAmount.toFixed(2))}
              </span>
            </div>
            <div className="flex justify-between text-slab-muted">
              <span>Biaya Tambahan</span>
              <span className="tabular-nums">
                + {formatRupiah(watchedAddCost || "0")}
              </span>
            </div>
            <div className="flex justify-between text-slab-muted">
              <span>Cashback</span>
              <span className="tabular-nums text-rose-300">
                - {formatRupiah(watchedCashback || "0")}
              </span>
            </div>
            <div className="flex items-baseline justify-between border-t border-[#324b3f] pt-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slab-muted">
                GRAND TOTAL FAKTUR
              </span>
              <span className="text-[22px] font-bold leading-tight tabular-nums text-emerald-300">
                {formatRupiah(grandTotal.toFixed(2))}
              </span>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-rail-border pt-4">
            <button
              type="button"
              onClick={() => router.push("/pembelian")}
              className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-[#324b3f] bg-slab-elevated px-3 text-xs font-semibold text-[#fdfcfa] transition-colors hover:bg-[#2b4237]"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setValue("status", PurchaseInvoiceStatus.DRAFT);
                void handleSubmit(onSubmit)();
              }}
              className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-[#324b3f] bg-slab-elevated px-3 text-xs font-semibold text-[#fdfcfa] transition-colors hover:bg-[#2b4237] disabled:opacity-50"
            >
              {submitting ? "Memproses..." : "Simpan sebagai Draft"}
            </button>
            <Button
              type="submit"
              disabled={submitting}
              onClick={() => setValue("status", PurchaseInvoiceStatus.POSTED)}
            >
              {submitting ? "Memproses Faktur..." : "Simpan & Terima Stok (FEFO)"}
            </Button>
          </div>
        </div>
      </section>
    </form>
  );
}
