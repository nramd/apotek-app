"use client";

import { PurchaseOrderType } from "@prisma/client";
import { Download, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { D, roundMoney } from "@/lib/decimal";
import type { DefectaAnalysisDto } from "@/server/analytics/queries";

type DraftRowState = {
  selected: boolean;
  qtyOrdered: string;
  estimatedUnitPrice: string;
};

export function DefectaClient({ initialData }: { initialData: DefectaAnalysisDto }) {
  const router = useRouter();
  const [supplierId, setSupplierId] = useState(
    initialData.suppliers[0]?.id ?? "",
  );
  const [warehouseId, setWarehouseId] = useState(
    initialData.warehouses.find((w) => w.isDefault)?.id ??
      initialData.warehouses[0]?.id ??
      "",
  );
  const [poType, setPoType] = useState<PurchaseOrderType>(
    PurchaseOrderType.REGULER,
  );
  const [notes, setNotes] = useState("Surat Pesanan otomatis dari Analisis Defecta");

  const [drafts, setDrafts] = useState<Record<string, DraftRowState>>(() => {
    const init: Record<string, DraftRowState> = {};
    for (const r of initialData.rows) {
      const needQty = Number(r.suggestedOrderQty);
      init[r.productId] = {
        selected: needQty > 0,
        qtyOrdered: needQty > 0 ? r.suggestedOrderQty : "10",
        estimatedUnitPrice: r.lastBuyPrice,
      };
    }
    return init;
  });

  const [submitting, setSubmitting] = useState(false);
  const [resultBanner, setResultBanner] = useState<{
    type: "success" | "error";
    text: string;
    poId?: string;
    poCode?: string;
  } | null>(null);

  const selectedItems = useMemo(() => {
    return initialData.rows
      .map((r) => ({ row: r, draft: drafts[r.productId] }))
      .filter(
        ({ draft }) =>
          draft?.selected && Number(draft.qtyOrdered) > 0,
      );
  }, [initialData.rows, drafts]);

  const estimatedTotal = useMemo(() => {
    let total = D(0);
    for (const { draft } of selectedItems) {
      if (!draft) continue;
      total = roundMoney(
        total.add(D(draft.qtyOrdered).mul(D(draft.estimatedUnitPrice || "0"))),
      );
    }
    return total;
  }, [selectedItems]);

  async function handleCreateAutoPo() {
    setResultBanner(null);
    if (!supplierId || !warehouseId) {
      setResultBanner({
        type: "error",
        text: "Pilih Supplier / PBF dan Gudang tujuan terlebih dahulu.",
      });
      return;
    }
    if (selectedItems.length === 0) {
      setResultBanner({
        type: "error",
        text: "Centang minimal 1 produk yang ingin dibuatkan PO.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/analytics/defecta/auto-po", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId,
          warehouseId,
          poType,
          notes: notes.trim() || null,
          items: selectedItems.map(({ row, draft }) => ({
            productId: row.productId,
            packagingUnitId: row.defaultUnitId,
            qtyOrdered: draft!.qtyOrdered,
            estimatedUnitPrice: draft!.estimatedUnitPrice || "0",
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setResultBanner({
          type: "error",
          text: json?.error?.message ?? "Gagal membuat Surat Pesanan otomatis.",
        });
        return;
      }

      setResultBanner({
        type: "success",
        text: `Surat Pesanan ${json.data.poCode} berhasil dibuat (${selectedItems.length} item).`,
        poId: json.data.id,
        poCode: json.data.poCode,
      });
      router.refresh();
    } catch {
      setResultBanner({
        type: "error",
        text: "Terjadi kesalahan jaringan saat membuat PO otomatis.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-slate-500">
            Status Kritis
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-rose-700">
            {initialData.summary.criticalCount} SKU
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-slate-500">
            Menipis / Perlu Order
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-amber-700">
            {initialData.summary.lowCount} SKU
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-slate-500">
            Stok Aman
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700">
            {initialData.summary.safeCount} SKU
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-slate-500">
            Item Dipilih Untuk PO
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-heading">
            {selectedItems.length} item · {formatRupiah(estimatedTotal.toFixed(2))}
          </p>
        </div>
      </div>

      <div className="erp-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <h2 className="text-sm font-bold text-heading">
            Generate Surat Pesanan (Auto-PO) dari Defecta
          </h2>
          <div className="flex items-center gap-2">
            <a
              href="/api/reports/export?type=defecta&format=csv"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </a>
            <a
              href="/api/reports/export?type=defecta&format=xls"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export Excel (.xls)
            </a>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <Field label="Supplier / PBF Tujuan" required>
            <Select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
            >
              {initialData.suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Gudang Penerimaan" required>
            <Select
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
            >
              {initialData.warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Jenis Surat Pesanan">
            <Select
              value={poType}
              onChange={(e) => setPoType(e.target.value as PurchaseOrderType)}
            >
              <option value={PurchaseOrderType.REGULER}>SP Reguler</option>
              <option value={PurchaseOrderType.PREKURSOR}>SP Prekursor</option>
              <option value={PurchaseOrderType.OOT}>SP OOT</option>
              <option value={PurchaseOrderType.NARKOTIKA}>SP Narkotika</option>
              <option value={PurchaseOrderType.PSIKOTROPIKA}>
                SP Psikotropika
              </option>
            </Select>
          </Field>
          <Field label="Catatan PO">
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setDrafts((prev) => {
                  const next = { ...prev };
                  for (const r of initialData.rows) {
                    if (Number(r.suggestedOrderQty) > 0) {
                      next[r.productId] = {
                        ...next[r.productId],
                        selected: true,
                      };
                    }
                  }
                  return next;
                });
              }}
            >
              Pilih Semua Yang Disarankan
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setDrafts((prev) => {
                  const next = { ...prev };
                  for (const key of Object.keys(next)) {
                    next[key] = { ...next[key], selected: false };
                  }
                  return next;
                });
              }}
            >
              Bersihkan Pilihan
            </Button>
          </div>
          <Button
            size="sm"
            disabled={submitting || selectedItems.length === 0}
            onClick={() => void handleCreateAutoPo()}
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            {submitting
              ? "Membuat PO..."
              : `Buat PO Otomatis (${selectedItems.length} item)`}
          </Button>
        </div>

        {resultBanner && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
              resultBanner.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            <span>{resultBanner.text}</span>
            {resultBanner.poCode && (
              <Link
                href="/pembelian/pesanan"
                className="font-bold underline hover:text-emerald-950"
              >
                Buka Daftar Surat Pesanan &rarr;
              </Link>
            )}
          </div>
        )}
      </div>

      <div className="erp-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="w-10 px-3 py-2.5 text-center">Pilih</th>
                <th className="px-3 py-2.5">Produk &amp; Status</th>
                <th className="px-3 py-2.5 text-right">Stok / Min</th>
                <th className="px-3 py-2.5 text-right">Laku ({initialData.periodDays}h)</th>
                <th className="px-3 py-2.5 text-right">Days of Supply</th>
                <th className="px-3 py-2.5 text-right">Saran</th>
                <th className="px-3 py-2.5 w-28 text-right">Qty PO</th>
                <th className="px-3 py-2.5 w-36 text-right">Est. Harga Beli</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {initialData.rows.map((r) => {
                const d = drafts[r.productId];
                const tone =
                  r.status === "CRITICAL"
                    ? "rose"
                    : r.status === "LOW"
                      ? "amber"
                      : "emerald";
                return (
                  <tr key={r.productId}>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="checkbox"
                        aria-label={`Pilih ${r.productName}`}
                        checked={d?.selected ?? false}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [r.productId]: {
                              ...prev[r.productId],
                              selected: e.target.checked,
                            },
                          }))
                        }
                        className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        <Badge tone={tone}>{r.status}</Badge>
                        <span className="font-semibold text-slate-900">
                          {r.productName}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {r.sku ?? "-"}
                        {r.lastSupplierName
                          ? ` · PBF terakhir: ${r.lastSupplierName}`
                          : ""}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      <span className="font-semibold text-slate-900">
                        {formatIndonesianNumber(r.currentStockBase, 0)}
                      </span>{" "}
                      / {r.stockMinimum} {r.defaultUnitLabel}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                      {formatIndonesianNumber(r.soldQtyPeriod, 0)} (
                      {formatIndonesianNumber(r.avgDailySales, 2)}/h)
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {r.daysOfSupply ? `${r.daysOfSupply} hari` : "∞"}
                    </td>
                    <td className="px-3 py-2 text-right font-bold tabular-nums text-primary">
                      {r.suggestedOrderQty} {r.defaultUnitLabel}
                    </td>
                    <td className="px-3 py-2">
                      <Input
                        type="number"
                        min="1"
                        step="any"
                        aria-label={`Qty PO ${r.productName}`}
                        value={d?.qtyOrdered ?? "1"}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [r.productId]: {
                              ...prev[r.productId],
                              qtyOrdered: e.target.value,
                            },
                          }))
                        }
                        className="h-8 text-right text-xs"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <Input
                        type="number"
                        min="0"
                        step="any"
                        aria-label={`Estimasi harga ${r.productName}`}
                        value={d?.estimatedUnitPrice ?? "0"}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [r.productId]: {
                              ...prev[r.productId],
                              estimatedUnitPrice: e.target.value,
                            },
                          }))
                        }
                        className="h-8 text-right text-xs"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
