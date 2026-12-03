"use client";

import { DrugClassification, PurchaseOrderType } from "@prisma/client";
import {
  AlertTriangle,
  ArrowRight,
  Download,
  FileClock,
  Printer,
  Search,
  ShoppingBag,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { StockCardDrawer } from "@/components/products/stock-card-drawer";
import { Badge, DrugClassBadge } from "@/components/ui/badge";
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

type StatusFilter = "ALL" | "CRITICAL" | "LOW" | "SAFE";

const VALID_CLASSES = new Set<string>(Object.values(DrugClassification));

function parseDrugClass(raw: string): DrugClassification | null {
  return VALID_CLASSES.has(raw) ? (raw as DrugClassification) : null;
}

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

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [pbfFilter, setPbfFilter] = useState<string>("");
  const [searchQ, setSearchQ] = useState("");
  const [drawerProductId, setDrawerProductId] = useState<string | null>(null);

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

  const uniqueLastSuppliers = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of initialData.rows) {
      if (r.lastSupplierId && r.lastSupplierName) {
        map.set(r.lastSupplierId, r.lastSupplierName);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [initialData.rows]);

  const filteredRows = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return initialData.rows.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (pbfFilter && r.lastSupplierId !== pbfFilter) return false;
      if (q) {
        const hitName = r.productName.toLowerCase().includes(q);
        const hitSku = r.sku?.toLowerCase().includes(q) ?? false;
        const hitSup = r.lastSupplierName?.toLowerCase().includes(q) ?? false;
        if (!hitName && !hitSku && !hitSup) return false;
      }
      return true;
    });
  }, [initialData.rows, statusFilter, pbfFilter, searchQ]);

  const selectedItems = useMemo(() => {
    return initialData.rows
      .map((r) => ({ row: r, draft: drafts[r.productId] }))
      .filter(({ draft }) => draft?.selected && Number(draft.qtyOrdered) > 0);
  }, [initialData.rows, drafts]);

  const hasControlledInSelection = useMemo(() => {
    return selectedItems.some(
      ({ row }) =>
        row.drugClassification === DrugClassification.NARKOTIKA ||
        row.drugClassification === DrugClassification.PSIKOTROPIKA,
    );
  }, [selectedItems]);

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

  function selectAllSuggestedVisible() {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const r of filteredRows) {
        if (Number(r.suggestedOrderQty) > 0) {
          next[r.productId] = {
            ...next[r.productId],
            selected: true,
          };
        }
      }
      return next;
    });
  }

  function clearSelection() {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(next)) {
        next[key] = { ...next[key], selected: false };
      }
      return next;
    });
  }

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
      {/* KPI Filter Strip */}
      <div className="grid gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) => (prev === "CRITICAL" ? "ALL" : "CRITICAL"))
          }
          className={`flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
            statusFilter === "CRITICAL"
              ? "border-rose-400 bg-rose-100/80"
              : "border-rose-200 bg-rose-50/70 hover:bg-rose-100/60"
          }`}
        >
          <span className="font-medium text-rose-900">Status Kritis</span>
          <span className="text-sm font-bold tabular-nums text-rose-700">
            {initialData.summary.criticalCount} SKU
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) => (prev === "LOW" ? "ALL" : "LOW"))
          }
          className={`flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
            statusFilter === "LOW"
              ? "border-amber-400 bg-amber-100/80"
              : "border-amber-200 bg-amber-50/70 hover:bg-amber-100/60"
          }`}
        >
          <span className="font-medium text-amber-900">Menipis / Perlu Order</span>
          <span className="text-sm font-bold tabular-nums text-amber-800">
            {initialData.summary.lowCount} SKU
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) => (prev === "SAFE" ? "ALL" : "SAFE"))
          }
          className={`flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
            statusFilter === "SAFE"
              ? "border-[#177a52] bg-[#ebf4ef]"
              : "border-[#dfe3e0] bg-[#fafbfa] hover:bg-[#f7f8f7]"
          }`}
        >
          <span className="font-medium text-[#4d5d55]">Stok Aman</span>
          <span className="text-sm font-bold tabular-nums text-[#177a52]">
            {initialData.summary.safeCount} SKU
          </span>
        </button>

        <div className="flex items-center justify-between rounded-xl border border-[#dfe3e0] bg-[#fafbfa] px-3.5 py-2.5">
          <span className="font-medium text-[#4d5d55]">Dipilih Untuk PO</span>
          <span className="text-sm font-bold tabular-nums text-[#15221c]">
            {selectedItems.length} item · {formatRupiah(estimatedTotal.toFixed(2))}
          </span>
        </div>
      </div>

      {/* Konfigurasi PO & Filter PBF */}
      <div className="space-y-3 rounded-xl border border-[#dfe3e0] bg-[#fafbfa] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfe3e0] pb-2.5">
          <h2 className="text-sm font-bold text-[#15221c]">
            Konfigurasi Surat Pesanan (Auto-PO)
          </h2>
          <div className="flex items-center gap-2">
            <a
              href="/api/reports/export?type=defecta&format=csv"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#cfd6d2] bg-[#fafbfa] px-3 text-xs font-semibold text-[#15221c] hover:bg-[#eef1ef]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </a>
            <a
              href="/api/reports/export?type=defecta&format=xls"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export Excel
            </a>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <Field label="Supplier / PBF Tujuan" required>
            <Select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="bg-[#fafbfa]"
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
              className="bg-[#fafbfa]"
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
              className="bg-[#fafbfa]"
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
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="bg-[#fafbfa]"
            />
          </Field>
        </div>

        {hasControlledInSelection && poType === PurchaseOrderType.REGULER && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
              Produk Narkotika/Psikotropika terpilih — disarankan menerbitkan SP khusus terpisah.
            </span>
            <button
              type="button"
              onClick={() => setPoType(PurchaseOrderType.PSIKOTROPIKA)}
              className="cursor-pointer rounded-md border border-amber-400 bg-[#fafbfa] px-2 py-0.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
            >
              Ubah ke SP Psikotropika
            </button>
          </div>
        )}

        {/* Filter Baris & Quick Select */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dfe3e0] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-56">
              <Search
                className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#5b6b63]"
                aria-hidden="true"
              />
              <Input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Cari produk, SKU, PBF..."
                className="h-8 bg-[#fafbfa] pl-8 pr-7 text-xs"
              />
              {searchQ && (
                <button
                  type="button"
                  onClick={() => setSearchQ("")}
                  aria-label="Hapus filter cari"
                  className="absolute right-2 top-2 cursor-pointer text-[#5b6b63] hover:text-[#15221c]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {uniqueLastSuppliers.length > 0 && (
              <Select
                aria-label="Filter berdasarkan PBF terakhir"
                value={pbfFilter}
                onChange={(e) => {
                  const next = e.target.value;
                  setPbfFilter(next);
                  if (next) setSupplierId(next);
                }}
                className="h-8 w-52 bg-[#fafbfa] text-xs"
              >
                <option value="">Semua PBF Terakhir</option>
                {uniqueLastSuppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    PBF: {s.name}
                  </option>
                ))}
              </Select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={selectAllSuggestedVisible}
            >
              Pilih Saran ({filteredRows.filter((r) => Number(r.suggestedOrderQty) > 0).length})
            </Button>
            <Button size="sm" variant="ghost" onClick={clearSelection}>
              Bersihkan
            </Button>
          </div>
        </div>

        {resultBanner && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              resultBanner.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            <span>{resultBanner.text}</span>
            {resultBanner.poId && (
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/pembelian/pesanan/${resultBanner.poId}/cetak`}
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-300 bg-[#fafbfa] px-2.5 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100"
                >
                  <Printer className="h-3 w-3" aria-hidden="true" />
                  Cetak SP
                </Link>
                <Link
                  href={`/pembelian/baru?poId=${resultBanner.poId}`}
                  className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#177a52] px-2.5 text-[11px] font-semibold text-[#fafbfa] hover:bg-[#126140]"
                >
                  Langsung Terima Faktur PBF
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Tabel Defecta */}
      <div className="overflow-hidden rounded-xl border border-[#dfe3e0] bg-[#fafbfa]">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#dfe3e0] text-xs">
            <thead className="bg-[#f3f5f3] text-left text-[11px] font-bold uppercase tracking-wider text-[#4d5d55]">
              <tr>
                <th className="w-10 px-3 py-2.5 text-center">Pilih</th>
                <th className="px-3 py-2.5">Produk, Golongan &amp; Status</th>
                <th className="px-3 py-2.5 text-right">Stok / Min</th>
                <th className="px-3 py-2.5 text-right">
                  Laku ({initialData.periodDays}h)
                </th>
                <th className="px-3 py-2.5 text-right">Days of Supply</th>
                <th className="px-3 py-2.5 text-right">Saran</th>
                <th className="w-28 px-3 py-2.5 text-right">Qty PO</th>
                <th className="w-36 px-3 py-2.5 text-right">Est. Harga Beli</th>
                <th className="px-3 py-2.5 text-right">Kartu Stok</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dfe3e0]">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-3 py-8 text-center text-[#5b6b63]"
                  >
                    Tidak ada produk yang cocok dengan filter defecta saat ini.
                  </td>
                </tr>
              ) : (
                filteredRows.map((r) => {
                  const d = drafts[r.productId];
                  const tone =
                    r.status === "CRITICAL"
                      ? "rose"
                      : r.status === "LOW"
                        ? "amber"
                        : "emerald";
                  const cls = parseDrugClass(r.drugClassification);
                  return (
                    <tr
                      key={r.productId}
                      className={`transition-colors ${
                        d?.selected ? "bg-[#ebf4ef]/45" : "hover:bg-[#f7f8f7]"
                      }`}
                    >
                      <td className="px-3 py-2.5 text-center">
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
                          className="h-4 w-4 cursor-pointer rounded border-[#cfd6d2] text-[#177a52] focus:ring-[#177a52]"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone={tone}>{r.status}</Badge>
                          {cls && <DrugClassBadge classification={cls} />}
                          <span className="font-semibold text-[#15221c]">
                            {r.productName}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#5b6b63]">
                          <span className="font-mono">{r.sku ?? "-"}</span>
                          {r.lastSupplierName
                            ? ` · PBF terakhir: ${r.lastSupplierName}`
                            : ""}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        <span className="font-semibold text-[#15221c]">
                          {formatIndonesianNumber(r.currentStockBase, 0)}
                        </span>{" "}
                        / {r.stockMinimum} {r.defaultUnitLabel}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-[#4d5d55]">
                        {formatIndonesianNumber(r.soldQtyPeriod, 0)} (
                        {formatIndonesianNumber(r.avgDailySales, 2)}/h)
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-[#3f4f47]">
                        {r.daysOfSupply ? `${r.daysOfSupply} hari` : "∞"}
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold tabular-nums text-[#177a52]">
                        {r.suggestedOrderQty} {r.defaultUnitLabel}
                      </td>
                      <td className="px-3 py-2.5">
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
                          className="h-8 bg-[#fafbfa] text-right text-xs tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2.5">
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
                          className="h-8 bg-[#fafbfa] text-right text-xs tabular-nums"
                        />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setDrawerProductId(r.productId)}
                          className="inline-flex h-7 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-[#cfd6d2] bg-[#f7f8f7] px-2.5 text-[11px] font-semibold text-[#15221c] hover:border-[#177a52] hover:bg-[#ebf4ef]"
                        >
                          <FileClock
                            className="h-3 w-3 text-[#177a52]"
                            aria-hidden="true"
                          />
                          Cek Stok
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sticky Bottom Settlement Slab untuk Auto-PO */}
      <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#15221c] px-4 py-3 text-[#fafbfa]">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#b9cbc1]">
            RINGKASAN SURAT PESANAN OTOMATIS ({selectedItems.length} ITEM DIPILIH)
          </div>
          <div className="mt-0.5 text-lg font-bold tabular-nums">
            Estimasi Nilai PO: {formatRupiah(estimatedTotal.toFixed(2))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            disabled={submitting || selectedItems.length === 0}
            onClick={() => void handleCreateAutoPo()}
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            {submitting
              ? "Membuat PO..."
              : `Buat PO Otomatis (${selectedItems.length} item)`}
          </Button>
        </div>
      </div>

      <StockCardDrawer
        productId={drawerProductId}
        initialTab="mutations"
        onClose={() => setDrawerProductId(null)}
      />
    </div>
  );
}
