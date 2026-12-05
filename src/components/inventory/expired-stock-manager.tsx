"use client";

import {
  AlertTriangle,
  CheckCircle2,
  FileClock,
  Flame,
  Search,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { StockCardDrawer } from "@/components/products/stock-card-drawer";
import { Badge, ExpiryBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { DecimalInput } from "@/components/ui/money-input";
import { SortableTh, TableContainer } from "@/components/ui/table-shell";
import { useTableSort } from "@/components/ui/use-table-sort";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { D, roundMoney } from "@/lib/decimal";
import type {
  ExpiredDisposalDto,
  ExpiringLotRow,
} from "@/server/inventory/dto";
import type { WarehouseDto } from "@/server/master/queries";

const HORIZON_PILLS: {
  id: "expired" | "30" | "90" | "180" | "all";
  label: string;
}[] = [
  { id: "expired", label: "Lewat ED" },
  { id: "30", label: "≤ 30 Hari" },
  { id: "90", label: "≤ 90 Hari" },
  { id: "180", label: "≤ 180 Hari" },
  { id: "all", label: "Semua Aktif" },
];

export function ExpiredStockManager({
  initialLots,
  initialDisposals,
  warehouses,
}: {
  initialLots: ExpiringLotRow[];
  initialDisposals: ExpiredDisposalDto[];
  warehouses: WarehouseDto[];
}) {
  const router = useRouter();
  const [lots, setLots] = useState(initialLots);
  const [disposals, setDisposals] = useState(initialDisposals);
  const [tab, setTab] = useState<"lots" | "history">("lots");
  const [warehouseId, setWarehouseId] = useState("");
  const [horizon, setHorizon] = useState<
    "all" | "expired" | "30" | "90" | "180"
  >("180");
  const [q, setQ] = useState("");

  // Drawer Kartu Stok & Batch FEFO
  const [drawerProductId, setDrawerProductId] = useState<string | null>(null);

  // Slide-over drawer pemusnahan batch
  const [selectedLot, setSelectedLot] = useState<ExpiringLotRow | null>(null);
  const [qtyDisposed, setQtyDisposed] = useState("");
  const [method, setMethod] = useState("Pemusnahan B3 / Pihak Ketiga");
  const [witnessName, setWitnessName] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedLot) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setSelectedLot(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedLot]);

  const urgencySummary = useMemo(() => {
    let expiredCount = 0;
    let criticalCount = 0;
    let warningCount = 0;
    let riskValue = D(0);
    for (const l of lots) {
      if (warehouseId && l.warehouseId !== warehouseId) continue;
      if (l.daysLeft <= 0) expiredCount += 1;
      else if (l.daysLeft <= 30) criticalCount += 1;
      else if (l.daysLeft <= 90) warningCount += 1;
      if (l.daysLeft <= 180) {
        riskValue = roundMoney(riskValue.add(D(l.stockValue)));
      }
    }
    return {
      expiredCount,
      criticalCount,
      warningCount,
      riskValue: riskValue.toFixed(2),
    };
  }, [lots, warehouseId]);

  const filteredLots = useMemo(() => {
    const query = q.trim().toLowerCase();
    return lots.filter((l) => {
      if (warehouseId && l.warehouseId !== warehouseId) return false;
      if (horizon === "expired" && l.daysLeft > 0) return false;
      if (horizon === "30" && l.daysLeft > 30) return false;
      if (horizon === "90" && l.daysLeft > 90) return false;
      if (horizon === "180" && l.daysLeft > 180) return false;
      if (
        query &&
        !l.productName.toLowerCase().includes(query) &&
        !l.batchCode.toLowerCase().includes(query) &&
        !(l.sku?.toLowerCase().includes(query) ?? false)
      ) {
        return false;
      }
      return true;
    });
  }, [lots, warehouseId, horizon, q]);

  const { sortKey, sortDir, toggleSort, sortedItems: sortedLots } = useTableSort(
    filteredLots,
    {
      name: (l) => l.productName,
      expiry: (l) => l.expireDate,
      qty: (l) => Number(l.qtyRemaining),
      value: (l) => Number(l.stockValue),
    },
  );

  function openDisposeForm(lot: ExpiringLotRow) {
    setSelectedLot(lot);
    setQtyDisposed(lot.qtyRemaining);
    setMethod("Pemusnahan B3 / Pihak Ketiga");
    setWitnessName("");
    setNotes("");
    setErrorMsg(null);
    setSuccessMsg(null);
  }

  async function handleDisposeSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedLot) return;
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/inventory/disposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stockLotId: selectedLot.id,
          qtyDisposed,
          method,
          witnessName,
          notes,
        }),
      });
      const json = (await res.json()) as {
        data?: ExpiredDisposalDto;
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Gagal memusnahkan stok batch.");
        return;
      }

      const created = json.data;
      setDisposals((prev) => [created, ...prev]);

      // Refresh lots from API so stock balance reflects immediately
      const reloadRes = await fetch("/api/inventory/disposals");
      if (reloadRes.ok) {
        const reloaded = (await reloadRes.json()) as {
          data?: { lots: ExpiringLotRow[]; disposals: ExpiredDisposalDto[] };
        };
        if (reloaded.data) {
          setLots(reloaded.data.lots);
          setDisposals(reloaded.data.disposals);
        }
      }

      setSelectedLot(null);
      setSuccessMsg(
        `Pemusnahan ${created.code} berhasil dicatat (${formatIndonesianNumber(created.qtyDisposed, 2)} ${created.unitLabel}).`,
      );
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Ringkasan Urgensi Batch */}
      <div className="grid gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setTab("lots");
            setHorizon("expired");
          }}
          className="flex cursor-pointer items-center justify-between rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 text-left transition-colors hover:bg-rose-100/70"
        >
          <span className="font-medium text-rose-900">Sudah Kedaluwarsa</span>
          <span className="text-sm font-bold tabular-nums text-rose-700">
            {urgencySummary.expiredCount} batch
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("lots");
            setHorizon("30");
          }}
          className="flex cursor-pointer items-center justify-between rounded-xl border border-rose-200 bg-surface px-3.5 py-2.5 text-left transition-colors hover:bg-rose-50/60"
        >
          <span className="font-medium text-muted-foreground">Kritis ≤ 30 Hari</span>
          <span className="text-sm font-bold tabular-nums text-rose-700">
            {urgencySummary.criticalCount} batch
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("lots");
            setHorizon("90");
          }}
          className="flex cursor-pointer items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-left transition-colors hover:bg-amber-100/70"
        >
          <span className="font-medium text-amber-900">Waspada ≤ 90 Hari</span>
          <span className="text-sm font-bold tabular-nums text-amber-800">
            {urgencySummary.warningCount} batch
          </span>
        </button>
        <div className="erp-card flex items-center justify-between px-4 py-3">
          <span className="font-medium text-muted-foreground">Nilai Risiko ED ≤180h</span>
          <span className="text-sm font-bold tabular-nums text-foreground">
            {formatRupiah(urgencySummary.riskValue)}
          </span>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
        <div className="inline-flex rounded-lg border border-border bg-muted p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setTab("lots")}
            className={`cursor-pointer rounded-md px-3 py-1.5 font-semibold transition-colors ${
              tab === "lots"
                ? "bg-surface text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Batch Mendekati / Lewat ED ({lots.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("history")}
            className={`cursor-pointer rounded-md px-3 py-1.5 font-semibold transition-colors ${
              tab === "history"
                ? "bg-surface text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Riwayat Pemusnahan ({disposals.length})
          </button>
        </div>
      </div>

      {tab === "lots" ? (
        <>
          <div className="erp-card flex flex-wrap items-center justify-between gap-2.5 p-3">
            <div className="relative min-w-0 w-full sm:min-w-[220px] sm:flex-1">
              <Search
                className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-quiet"
                aria-hidden="true"
              />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari nama produk, SKU, atau nomor batch..."
                className="bg-surface pl-8"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex flex-wrap rounded-lg border border-border bg-muted p-0.5 text-xs">
                {HORIZON_PILLS.map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setHorizon(pill.id)}
                    className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors ${
                      horizon === pill.id
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              <Select
                aria-label="Filter gudang kedaluwarsa"
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
                className="w-40 bg-surface"
              >
                <option value="">Semua Gudang</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <TableContainer>
            <table className="min-w-full divide-y divide-border text-[13px]">
              <thead className="border-b border-border bg-surface text-left text-[13px] font-semibold text-foreground-secondary">
                <tr>
                  <SortableTh
                    label="Produk & SKU"
                    active={sortKey === "name"}
                    direction={sortDir}
                    onClick={() => toggleSort("name")}
                  />
                  <th className="px-4 py-3.5">Gudang &amp; Rak</th>
                  <SortableTh
                    label="Batch & Tgl ED"
                    active={sortKey === "expiry"}
                    direction={sortDir}
                    onClick={() => toggleSort("expiry")}
                  />
                  <SortableTh
                    label="Sisa Stok"
                    align="right"
                    active={sortKey === "qty"}
                    direction={sortDir}
                    onClick={() => toggleSort("qty")}
                  />
                  <SortableTh
                    label="Nilai HPP"
                    align="right"
                    active={sortKey === "value"}
                    direction={sortDir}
                    onClick={() => toggleSort("value")}
                  />
                  <th className="px-4 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
                <tbody className="divide-y divide-border">
                  {sortedLots.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-10 text-center text-quiet"
                      >
                        Tidak ada batch aktif pada rentang filter ini.
                      </td>
                    </tr>
                  ) : (
                    sortedLots.map((lot) => (
                      <tr
                        key={lot.id}
                        className="transition-colors hover:bg-surface-subtle"
                      >
                        <td className="px-3.5 py-2.5">
                          <div className="font-semibold text-foreground">
                            {lot.productName}
                          </div>
                          <div className="font-mono text-[11px] text-quiet">
                            {lot.sku ?? "-"}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-foreground-secondary">
                          <div>{lot.warehouseName}</div>
                          {lot.rackName && (
                            <div className="text-[11px] text-quiet">
                              {lot.rackName.toLowerCase().startsWith("rak")
                                ? lot.rackName
                                : `Rak ${lot.rackName}`}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums">
                          <ExpiryBadge
                            expireDate={lot.expireDate}
                            batchCode={lot.batchCode}
                          />
                          <div className="mt-0.5 text-[10px] text-quiet">
                            ED {lot.expireDate} ({lot.daysLeft} hari)
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-foreground">
                          {formatIndonesianNumber(lot.qtyRemaining, 2)}{" "}
                          {lot.unitLabel}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-foreground-secondary">
                          {formatRupiah(lot.stockValue)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDrawerProductId(lot.productId)}
                              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-border-strong bg-surface-subtle px-2.5 text-[11px] font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary-soft"
                            >
                              <FileClock
                                className="h-3 w-3 text-primary"
                                aria-hidden="true"
                              />
                              Kartu Stok
                            </button>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => openDisposeForm(lot)}
                            >
                              <Flame className="h-3 w-3" aria-hidden="true" />
                              Musnahkan
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </TableContainer>
        </>
      ) : (
        <TableContainer>
          <table className="min-w-full divide-y divide-border text-[13px]">
            <thead className="border-b border-border bg-surface text-left text-[13px] font-semibold text-foreground-secondary">
                <tr>
                  <th className="px-3.5 py-2.5">Kode &amp; Tanggal</th>
                  <th className="px-3 py-2.5">Produk &amp; Batch</th>
                  <th className="px-3 py-2.5">Gudang</th>
                  <th className="px-3 py-2.5 text-right">Qty Dimusnahkan</th>
                  <th className="px-3 py-2.5 text-right">Nilai Kerugian</th>
                  <th className="px-3.5 py-2.5">Metode &amp; Saksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {disposals.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-3 py-8 text-center text-quiet"
                    >
                      Belum ada riwayat pemusnahan stok kedaluwarsa.
                    </td>
                  </tr>
                ) : (
                  disposals.map((d) => (
                    <tr
                      key={d.id}
                      className="transition-colors hover:bg-surface-subtle"
                    >
                      <td className="px-3.5 py-2.5">
                        <div className="font-mono font-bold text-foreground">
                          {d.code}
                        </div>
                        <div className="text-[11px] tabular-nums text-quiet">
                          {new Intl.DateTimeFormat("id-ID", {
                            dateStyle: "short",
                            timeStyle: "short",
                            timeZone: "Asia/Jakarta",
                          }).format(new Date(d.disposedAt))}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-foreground">
                          {d.productName}
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {d.batchCode} · ED {d.expireDate}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-foreground-secondary">
                        {d.warehouseName}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-foreground">
                        {formatIndonesianNumber(d.qtyDisposed, 2)} {d.unitLabel}
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold tabular-nums text-rose-700">
                        {formatRupiah(d.totalLossValue)}
                      </td>
                      <td className="px-3.5 py-2.5 text-foreground-secondary">
                        <div>{d.method}</div>
                        {d.witnessName && (
                          <div className="text-[11px] text-quiet">
                            Saksi: {d.witnessName}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
        </TableContainer>
      )}

      {/* Slide-Over Drawer Pemusnahan Batch */}
      {selectedLot && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slab/35 backdrop-blur-[1px]"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedLot(null);
            }
          }}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={`Pemusnahan Batch ${selectedLot.batchCode}`}
            className="flex h-full w-full max-w-lg flex-col border-l border-border bg-surface text-foreground shadow-[-12px_0_32px_-12px_rgba(16,18,35,0.18)]"
          >
            <header className="flex items-start justify-between gap-3 border-b border-border bg-surface-subtle px-5 py-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge tone="rose">
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                    Berita Acara Pemusnahan
                  </Badge>
                  <ExpiryBadge
                    expireDate={selectedLot.expireDate}
                    batchCode={selectedLot.batchCode}
                  />
                </div>
                <h2 className="text-lg font-bold tracking-tight text-foreground">
                  {selectedLot.productName}
                </h2>
                <p className="text-xs tabular-nums text-muted-foreground">
                  {selectedLot.warehouseName} · Sisa:{" "}
                  <span className="font-semibold text-foreground">
                    {formatIndonesianNumber(selectedLot.qtyRemaining, 2)}{" "}
                    {selectedLot.unitLabel}
                  </span>{" "}
                  (Nilai {formatRupiah(selectedLot.stockValue)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLot(null)}
                aria-label="Tutup form pemusnahan"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border-strong bg-surface text-foreground-secondary hover:bg-muted"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </header>

            <form
              onSubmit={handleDisposeSubmit}
              className="flex flex-1 flex-col justify-between overflow-y-auto px-5 py-4"
            >
              <div className="space-y-4">
                {errorMsg && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                    {errorMsg}
                  </div>
                )}

                <Field
                  label={`Qty Dimusnahkan (${selectedLot.unitLabel})`}
                  required
                >
                  <DecimalInput
                    dp={4}
                    value={qtyDisposed}
                    onChange={setQtyDisposed}
                  />
                </Field>

                <Field label="Metode Pemusnahan" required>
                  <Input
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                  />
                </Field>

                <Field label="Saksi / Petugas Berita Acara">
                  <Input
                    value={witnessName}
                    onChange={(e) => setWitnessName(e.target.value)}
                    placeholder="Nama apoteker / saksi Dinkes"
                  />
                </Field>

                <Field label="Catatan Berita Acara">
                  <Textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Nomor berita acara atau keterangan tambahan..."
                  />
                </Field>
              </div>

              <div className="mt-6 flex items-center justify-end gap-2 border-t border-border pt-4">
                <Button
                  variant="secondary"
                  onClick={() => setSelectedLot(null)}
                >
                  Batal
                </Button>
                <Button type="submit" variant="danger" disabled={submitting}>
                  <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                  {submitting ? "Memproses..." : "Musnahkan Stok Batch"}
                </Button>
              </div>
            </form>
          </aside>
        </div>
      )}

      <StockCardDrawer
        productId={drawerProductId}
        initialTab="fefo"
        onClose={() => setDrawerProductId(null)}
      />
    </div>
  );
}
