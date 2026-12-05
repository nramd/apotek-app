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
import {
  SortableTh,
  TableContainer,
} from "@/components/ui/table-shell";
import { useTableSort } from "@/components/ui/use-table-sort";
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

  const { sortKey, sortDir, toggleSort, sortedItems } = useTableSort(
    filteredRows,
    {
      name: (r) => r.productName,
      stock: (r) => Number(r.currentStockBase),
      sold: (r) => Number(r.soldQtyPeriod),
      dos: (r) => (r.daysOfSupply ? Number(r.daysOfSupply) : Number.MAX_SAFE_INTEGER),
      suggested: (r) => Number(r.suggestedOrderQty),
    },
  );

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
              ? "border-primary bg-primary-soft"
              : "erp-card hover:bg-surface-subtle"
          }`}
        >
          <span className="font-medium text-muted-foreground">Stok Aman</span>
          <span className="text-sm font-bold tabular-nums text-primary">
            {initialData.summary.safeCount} SKU
          </span>
        </button>

        <div className="erp-card flex items-center justify-between px-3.5 py-2.5">
          <span className="font-medium text-muted-foreground">Dipilih Untuk PO</span>
          <span className="text-sm font-bold tabular-nums text-foreground">
            {selectedItems.length} item · {formatRupiah(estimatedTotal.toFixed(2))}
          </span>
        </div>
      </div>

      {/* Konfigurasi PO & Filter PBF */}
      <div className="erp-card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
          <h2 className="text-sm font-bold text-foreground">
            Konfigurasi Surat Pesanan (Auto-PO)
          </h2>
          <div className="flex items-center gap-2">
            <a
              href="/api/reports/export?type=defecta&format=csv"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground hover:bg-muted"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </a>
            <a
              href="/api/reports/export?type=defecta&format=xls"
              className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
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
              className="bg-surface"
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
              className="bg-surface"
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
              className="bg-surface"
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
              className="bg-surface"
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
              className="cursor-pointer rounded-md border border-amber-400 bg-surface px-2 py-0.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
            >
              Ubah ke SP Psikotropika
            </button>
          </div>
        )}

        {/* Filter Baris & Quick Select */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-56">
              <Search
                className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-quiet"
                aria-hidden="true"
              />
              <Input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Cari produk, SKU, PBF..."
                className="h-8 bg-surface pl-8 pr-7 text-xs"
              />
              {searchQ && (
                <button
                  type="button"
                  onClick={() => setSearchQ("")}
                  aria-label="Hapus filter cari"
                  className="absolute right-2 top-2 cursor-pointer text-quiet hover:text-foreground"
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
                className="h-8 w-52 bg-surface text-xs"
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
                  className="inline-flex h-7.5 items-center gap-1 rounded-[9px] border border-primary-border bg-primary-soft px-2.5 text-[11px] font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
                >
                  <Printer className="h-3 w-3" aria-hidden="true" />
                  Cetak SP
                </Link>
                <Link
                  href={`/pembelian/baru?poId=${resultBanner.poId}`}
                  className="inline-flex h-7.5 items-center gap-1 rounded-[9px] bg-primary px-2.5 text-[11px] font-semibold text-primary-foreground hover:bg-primary-hover"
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
      <TableContainer>
        <table className="min-w-full divide-y divide-border text-xs">
          <thead className="border-b border-border bg-surface">
            <tr>
              <th className="w-10 px-4 py-3.5 text-center text-[13px] font-semibold text-foreground-secondary">
                Pilih
              </th>
              <SortableTh
                label="Produk, Golongan & Status"
                active={sortKey === "name"}
                direction={sortDir}
                onClick={() => toggleSort("name")}
              />
              <SortableTh
                label="Stok / Min"
                align="right"
                active={sortKey === "stock"}
                direction={sortDir}
                onClick={() => toggleSort("stock")}
              />
              <SortableTh
                label={`Laku (${initialData.periodDays}h)`}
                align="right"
                active={sortKey === "sold"}
                direction={sortDir}
                onClick={() => toggleSort("sold")}
              />
              <SortableTh
                label="Days of Supply"
                align="right"
                active={sortKey === "dos"}
                direction={sortDir}
                onClick={() => toggleSort("dos")}
              />
              <SortableTh
                label="Saran"
                align="right"
                active={sortKey === "suggested"}
                direction={sortDir}
                onClick={() => toggleSort("suggested")}
              />
              <th className="w-28 px-4 py-3.5 text-right text-[13px] font-semibold text-foreground-secondary">
                Qty PO
              </th>
              <th className="w-36 px-4 py-3.5 text-right text-[13px] font-semibold text-foreground-secondary">
                Est. Harga Beli
              </th>
              <th className="px-4 py-3.5 text-right text-[13px] font-semibold text-foreground-secondary">
                Kartu Stok
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {sortedItems.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  className="px-4 py-10 text-center text-quiet"
                >
                  Tidak ada produk yang cocok dengan filter defecta saat ini.
                </td>
              </tr>
            ) : (
              sortedItems.map((r) => {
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
                        d?.selected ? "bg-primary-soft/45" : "hover:bg-surface-subtle"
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
                          className="h-4 w-4 cursor-pointer rounded border-border-strong text-primary focus:ring-primary"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone={tone}>{r.status}</Badge>
                          {cls && <DrugClassBadge classification={cls} />}
                          <span className="font-semibold text-foreground">
                            {r.productName}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-quiet">
                          <span className="font-mono">{r.sku ?? "-"}</span>
                          {r.lastSupplierName
                            ? ` · PBF terakhir: ${r.lastSupplierName}`
                            : ""}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        <span className="font-semibold text-foreground">
                          {formatIndonesianNumber(r.currentStockBase, 0)}
                        </span>{" "}
                        / {r.stockMinimum} {r.defaultUnitLabel}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                        {formatIndonesianNumber(r.soldQtyPeriod, 0)} (
                        {formatIndonesianNumber(r.avgDailySales, 2)}/h)
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-foreground-secondary">
                        {r.daysOfSupply ? `${r.daysOfSupply} hari` : "∞"}
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold tabular-nums text-primary">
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
                          className="h-8 bg-surface text-right text-xs tabular-nums"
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
                          className="h-8 bg-surface text-right text-xs tabular-nums"
                        />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setDrawerProductId(r.productId)}
                          className="inline-flex h-7 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-border-strong bg-surface-subtle px-2.5 text-[11px] font-semibold text-foreground hover:border-primary hover:bg-primary-soft"
                        >
                          <FileClock
                            className="h-3 w-3 text-primary"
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
      </TableContainer>

      {/* Sticky Bottom Settlement Slab untuk Auto-PO */}
      <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-slab px-4 py-3 text-slab-ink shadow-[0_8px_24px_-12px_rgba(20,17,34,0.35)]">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slab-muted">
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
