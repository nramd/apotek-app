"use client";

import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  ExternalLink,
  Layers,
  Lock,
  Package,
  Pencil,
  RefreshCw,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Badge,
  DrugClassBadge,
  ExpiryBadge,
  StockStatusBadge,
} from "@/components/ui/badge";
import { Select } from "@/components/ui/form-controls";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { D } from "@/lib/decimal";
import {
  computeMarginPercent,
  getMutationTypeMeta,
} from "@/lib/pharmacy-semantics";
import type {
  ProductStockCardDrawerDto,
  ProductStockCardRange,
} from "@/server/products/dto";

export type StockCardDrawerTab = "fefo" | "mutations" | "pricing";

function formatIsoTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function StockCardDrawer({
  productId,
  initialTab = "fefo",
  onClose,
}: {
  productId: string | null;
  initialTab?: StockCardDrawerTab;
  onClose: () => void;
}) {
  const drawerKey = `${productId ?? ""}:${initialTab}`;
  const [tabOverride, setTabOverride] = useState<{
    key: string;
    tab: StockCardDrawerTab;
  } | null>(null);
  const tab = tabOverride?.key === drawerKey ? tabOverride.tab : initialTab;
  const setTab = (next: StockCardDrawerTab) =>
    setTabOverride({ key: drawerKey, tab: next });

  const [range, setRange] = useState<ProductStockCardRange>("90d");
  const [warehouseId, setWarehouseId] = useState<string>("");
  const [reloadNonce, setReloadNonce] = useState(0);

  const [data, setData] = useState<ProductStockCardDrawerDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!productId) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [productId, onClose]);

  useEffect(() => {
    if (!productId) return;
    const ctrl = new AbortController();
    async function load() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const params = new URLSearchParams({ range });
        if (warehouseId) params.set("warehouseId", warehouseId);
        const res = await fetch(
          `/api/products/${productId}/stock-card?${params.toString()}`,
          { signal: ctrl.signal },
        );
        const json = (await res.json()) as {
          data?: ProductStockCardDrawerDto;
          error?: { message?: string };
        };
        if (!res.ok || !json.data) {
          setErrorMsg(
            json.error?.message ?? "Gagal memuat kartu stok dan batch FEFO.",
          );
          return;
        }
        setData(json.data);
      } catch (err) {
        if ((err as { name?: string })?.name !== "AbortError") {
          setErrorMsg("Terjadi gangguan koneksi saat memuat kartu stok.");
        }
      } finally {
        if (!ctrl.signal.aborted) {
          setLoading(false);
        }
      }
    }
    void load();
    return () => ctrl.abort();
  }, [productId, range, warehouseId, reloadNonce]);

  if (!productId) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slab/35 backdrop-blur-[1px]"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={data ? `Kartu Stok ${data.product.name}` : "Kartu Stok & Batch FEFO"}
        className="flex h-full w-full max-w-2xl flex-col border-l border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] text-foreground"
      >
        {/* Header Drawer */}
        <header className="flex items-start justify-between gap-3 border-b border-border bg-surface-subtle px-5 py-4">
          <div className="min-w-0 flex-1 space-y-1.5">
            {data ? (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  <DrugClassBadge classification={data.product.drugClassification} />
                  {data.product.isPrescriptionRequired && (
                    <Badge tone="rose">
                      <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                      Wajib Resep
                    </Badge>
                  )}
                  <StockStatusBadge
                    stockBase={data.summary.currentStockQty}
                    minStock={data.product.stockMinimum}
                    unitLabel={data.product.defaultUnitLabel}
                  />
                </div>
                <h2 className="truncate text-lg font-bold tracking-tight text-foreground">
                  {data.product.name}
                </h2>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {data.product.zatAktif && <span>{data.product.zatAktif}</span>}
                  {data.product.sku && (
                    <span className="font-mono text-[11px] text-foreground-secondary">
                      SKU: {data.product.sku}
                    </span>
                  )}
                  {data.product.barcode && (
                    <span className="font-mono text-[11px] text-quiet">
                      BC: {data.product.barcode}
                    </span>
                  )}
                  {data.product.rackLocationName && (
                    <span>
                      {data.product.rackLocationName.toLowerCase().startsWith("rak")
                        ? data.product.rackLocationName
                        : `Rak ${data.product.rackLocationName}`}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <div className="space-y-2 py-1">
                <div className="h-4 w-32 animate-pulse rounded bg-border" />
                <div className="h-6 w-64 animate-pulse rounded bg-border" />
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {data && (
              <>
                <Link
                  href={`/master/produk/${data.product.id}`}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border-strong bg-surface px-2.5 text-[11px] font-semibold text-foreground transition-colors hover:bg-muted"
                >
                  <Pencil className="h-3 w-3" aria-hidden="true" />
                  Edit Master
                </Link>
                <Link
                  href={`/laporan?tab=kartu-stok&productId=${data.product.id}`}
                  className="hidden h-8 items-center gap-1 rounded-lg border border-border-strong bg-surface px-2.5 text-[11px] font-semibold text-foreground-secondary transition-colors hover:bg-muted sm:inline-flex"
                >
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  Laporan
                </Link>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel kartu stok"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border-strong bg-surface text-foreground-secondary transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Body Drawer */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {errorMsg ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-rose-300 bg-surface px-2.5 text-[11px] font-semibold text-rose-800 hover:bg-rose-100"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                Coba Lagi
              </button>
            </div>
          ) : loading && !data ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-16 animate-pulse rounded-xl border border-border bg-muted"
                  />
                ))}
              </div>
              <div className="h-48 animate-pulse rounded-xl border border-border bg-muted" />
            </div>
          ) : data ? (
            <>
              {/* 4 KPI Strip */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl border border-border bg-surface-subtle px-3 py-2.5">
                  <div className="text-[11px] font-semibold text-muted-foreground">
                    Stok Aktif
                  </div>
                  <div className="mt-1 text-base font-bold tabular-nums text-foreground">
                    {formatIndonesianNumber(data.summary.currentStockQty, 2)}{" "}
                    <span className="text-xs font-medium text-muted-foreground">
                      {data.product.defaultUnitLabel}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[10px] tabular-nums text-quiet">
                    {data.summary.activeBatchCount} batch · Min {data.product.stockMinimum}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-surface-subtle px-3 py-2.5">
                  <div className="text-[11px] font-semibold text-muted-foreground">
                    Masuk ({range === "all" ? "Semua" : range === "30d" ? "30h" : "90h"})
                  </div>
                  <div className="mt-1 flex items-center gap-1 text-base font-bold tabular-nums text-primary">
                    <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                    +{formatIndonesianNumber(data.summary.qtyIn, 2)}
                  </div>
                  <div className="mt-0.5 text-[10px] tabular-nums text-quiet">
                    Awal: {formatIndonesianNumber(data.summary.openingQty, 2)}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-surface-subtle px-3 py-2.5">
                  <div className="text-[11px] font-semibold text-muted-foreground">
                    Keluar ({range === "all" ? "Semua" : range === "30d" ? "30h" : "90h"})
                  </div>
                  <div className="mt-1 flex items-center gap-1 text-base font-bold tabular-nums text-rose-700">
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    -{formatIndonesianNumber(data.summary.qtyOut, 2)}
                  </div>
                  <div className="mt-0.5 text-[10px] tabular-nums text-quiet">
                    Akhir: {formatIndonesianNumber(data.summary.closingQty, 2)}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-surface-subtle px-3 py-2.5">
                  <div className="text-[11px] font-semibold text-muted-foreground">
                    Valuasi Stok (HPP)
                  </div>
                  <div className="mt-1 text-base font-bold tabular-nums text-foreground">
                    {formatRupiah(data.summary.totalStockValue)}
                  </div>
                  <div className="mt-0.5 text-[10px] tabular-nums text-quiet">
                    HNA: {formatRupiah(data.product.priceBuyRef)}
                  </div>
                </div>
              </div>

              {/* Filter & Navigation Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div className="inline-flex rounded-lg border border-border bg-muted p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setTab("fefo")}
                    className={`cursor-pointer rounded-md px-3 py-1.5 font-semibold transition-colors ${
                      tab === "fefo"
                        ? "bg-surface text-primary shadow-2xs ring-1 ring-border"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Urutan Batch FEFO ({data.fefoLots.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("mutations")}
                    className={`cursor-pointer rounded-md px-3 py-1.5 font-semibold transition-colors ${
                      tab === "mutations"
                        ? "bg-surface text-primary shadow-2xs ring-1 ring-border"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Kartu Stok ({data.mutations.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("pricing")}
                    className={`cursor-pointer rounded-md px-3 py-1.5 font-semibold transition-colors ${
                      tab === "pricing"
                        ? "bg-surface text-primary shadow-2xs ring-1 ring-border"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Satuan &amp; Harga ({data.product.units.length})
                  </button>
                </div>

                <Select
                  aria-label="Filter gudang di kartu stok"
                  value={warehouseId}
                  onChange={(e) => setWarehouseId(e.target.value)}
                  className="h-8 w-44 text-xs"
                >
                  <option value="">Semua Gudang</option>
                  {data.warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </Select>
              </div>

              {/* Tab 1: Urutan Batch FEFO */}
              {tab === "fefo" && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarClock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      Diurutkan otomatis berdasarkan tanggal kedaluwarsa terdekat (FEFO).
                    </span>
                    <Link
                      href="/persediaan/kadaluarsa"
                      className="font-semibold text-primary hover:underline"
                    >
                      Kelola Stok ED &rarr;
                    </Link>
                  </div>

                  {data.fefoLots.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border-strong bg-surface-subtle px-4 py-8 text-center text-xs text-muted-foreground">
                      Belum ada batch stok aktif pada gudang terpilih.
                    </div>
                  ) : (
                    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)]">
                      {data.fefoLots.map((lot) => {
                        const rem = D(lot.qtyRemaining);
                        const init = D(lot.qtyInitial);
                        const pctRaw = init.gt(0)
                          ? rem.div(init).mul(100).toNumber()
                          : 100;
                        const pct = Math.max(0, Math.min(100, pctRaw));
                        const isFirst = lot.fefoRank === 1;

                        return (
                          <div
                            key={lot.id}
                            className={`flex flex-wrap items-center justify-between gap-3 px-3.5 py-3 text-xs ${
                              isFirst ? "bg-primary-soft/60" : ""
                            }`}
                          >
                            <div className="min-w-[200px] space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`inline-flex h-5 items-center rounded-md px-1.5 font-mono text-[10px] font-bold tabular-nums ${
                                    isFirst
                                      ? "bg-primary text-[#fdfcfa]"
                                      : "bg-muted text-foreground-secondary"
                                  }`}
                                >
                                  #{lot.fefoRank}
                                  {isFirst ? " Prioritas" : ""}
                                </span>
                                <span className="font-mono font-bold text-foreground">
                                  {lot.batchCode}
                                </span>
                                <ExpiryBadge expireDate={lot.expireDate} />
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground tabular-nums">
                                <span>{lot.warehouseName}</span>
                                <span>· Masuk: {lot.suppliedAt}</span>
                                <span>· ED: {lot.expireDate}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-4 text-right tabular-nums">
                              <div className="w-28">
                                <div className="font-bold text-foreground">
                                  {formatIndonesianNumber(lot.qtyRemaining, 2)}{" "}
                                  <span className="text-[11px] font-normal text-muted-foreground">
                                    / {formatIndonesianNumber(lot.qtyInitial, 2)}{" "}
                                    {data.product.defaultUnitLabel}
                                  </span>
                                </div>
                                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-border">
                                  <div
                                    className="h-full rounded-full bg-primary"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>

                              <div className="min-w-[92px]">
                                <div className="font-semibold text-foreground">
                                  {formatRupiah(lot.unitCost)}
                                </div>
                                <div className="text-[10px] text-quiet">
                                  Total: {formatRupiah(lot.stockValue)}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Kartu Stok & Riwayat Mutasi */}
              {tab === "mutations" && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted p-0.5 text-[11px]">
                      {(
                        [
                          { id: "30d", label: "30 Hari" },
                          { id: "90d", label: "90 Hari" },
                          { id: "all", label: "Semua" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setRange(opt.id)}
                          className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition-colors ${
                            range === opt.id
                              ? "bg-primary text-[#fdfcfa]"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <span className="text-[11px] tabular-nums text-quiet">
                      Periode {data.from} s.d. {data.to}
                    </span>
                  </div>

                  {data.mutations.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border-strong bg-surface-subtle px-4 py-8 text-center text-xs text-muted-foreground">
                      Belum ada riwayat mutasi stok pada periode dan gudang ini.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)]">
                      <table className="min-w-full divide-y divide-border text-xs">
                        <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          <tr>
                            <th className="px-3 py-2">Waktu &amp; Jenis</th>
                            <th className="px-3 py-2">Batch &amp; Dokumen</th>
                            <th className="px-3 py-2 text-right">Mutasi</th>
                            <th className="px-3 py-2 text-right">Saldo Akhir</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {data.mutations.map((m) => {
                            const meta = getMutationTypeMeta(m.mutationType);
                            const deltaDec = D(m.qtyDelta);
                            const isIn = deltaDec.gt(0);
                            return (
                              <tr key={m.id} className="hover:bg-surface-subtle">
                                <td className="px-3 py-2.5">
                                  <Badge tone={meta.tone}>{meta.label}</Badge>
                                  <div className="mt-1 text-[11px] tabular-nums text-muted-foreground">
                                    {formatIsoTimestamp(m.createdAt)} · {m.warehouseName}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5">
                                  <div className="font-mono text-[11px] font-semibold text-foreground">
                                    {m.documentCode}
                                  </div>
                                  <div className="mt-0.5 font-mono text-[10px] text-quiet">
                                    Batch {m.batchCode} · ED {m.expireDate}
                                  </div>
                                  {m.notes && (
                                    <div className="mt-0.5 text-[10px] text-muted-foreground">
                                      {m.notes}
                                    </div>
                                  )}
                                </td>
                                <td
                                  className={`px-3 py-2.5 text-right font-bold tabular-nums ${
                                    isIn ? "text-primary" : "text-rose-700"
                                  }`}
                                >
                                  {isIn ? "+" : ""}
                                  {formatIndonesianNumber(m.qtyDelta, 2)}{" "}
                                  {data.product.defaultUnitLabel}
                                </td>
                                <td className="px-3 py-2.5 text-right tabular-nums">
                                  <div className="font-bold text-foreground">
                                    {formatIndonesianNumber(m.balanceAfter, 2)}{" "}
                                    {data.product.defaultUnitLabel}
                                  </div>
                                  <div className="text-[10px] text-quiet">
                                    Awal: {formatIndonesianNumber(m.balanceBefore, 2)}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: HNA, Harga Jual & Satuan */}
              {tab === "pricing" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl border border-border bg-surface-subtle px-3.5 py-2.5">
                      <div className="text-[11px] font-semibold text-muted-foreground">
                        HNA Acuan ({data.product.defaultUnitLabel})
                      </div>
                      <div className="mt-1 text-base font-bold tabular-nums text-foreground">
                        {formatRupiah(data.product.priceBuyRef)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-border bg-surface-subtle px-3.5 py-2.5">
                      <div className="text-[11px] font-semibold text-muted-foreground">
                        HET Terdaftar
                      </div>
                      <div className="mt-1 text-base font-bold tabular-nums text-foreground">
                        {D(data.product.priceHet).gt(0)
                          ? formatRupiah(data.product.priceHet)
                          : "-"}
                      </div>
                    </div>
                  </div>

                  <div className="divide-y divide-border overflow-hidden rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)]">
                    {data.product.units.map((unit) => {
                      const ratio = D(unit.dividend).div(D(unit.divisor));
                      const unitHna = D(data.product.priceBuyRef).mul(ratio).toFixed(2);
                      const margin = computeMarginPercent(unitHna, unit.sellPrice);
                      return (
                        <div
                          key={unit.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <Package
                              className="h-4 w-4 text-primary"
                              aria-hidden="true"
                            />
                            <div>
                              <div className="flex items-center gap-1.5 font-semibold text-foreground">
                                <span>{unit.label}</span>
                                {unit.isDefault && (
                                  <Badge tone="emerald">Satuan Dasar</Badge>
                                )}
                              </div>
                              <div className="text-[11px] tabular-nums text-muted-foreground">
                                {unit.ratioLabel} · HNA Konversi: {formatRupiah(unitHna)}
                              </div>
                            </div>
                          </div>

                          <div className="text-right tabular-nums">
                            <div className="text-sm font-bold text-foreground">
                              {unit.sellPrice ? formatRupiah(unit.sellPrice) : "-"}
                            </div>
                            {margin !== null && (
                              <div className="text-[11px] font-semibold text-status-success">
                                Margin +{margin}%
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>

        {/* Footer Drawer */}
        {data && (
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-subtle px-5 py-3 text-xs">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              Tekan <kbd className="rounded border border-border-strong bg-surface px-1.5 py-0.5 font-mono text-[10px]">Esc</kbd> untuk menutup
            </span>
            <Link
              href={`/pembelian/baru`}
              className="inline-flex h-8 items-center rounded-lg bg-primary px-3 text-xs font-semibold text-[#fdfcfa] transition-colors hover:bg-primary-hover"
            >
              + Terima Stok Baru (PBF)
            </Link>
          </footer>
        )}
      </aside>
    </div>
  );
}
