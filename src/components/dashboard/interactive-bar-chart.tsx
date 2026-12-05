"use client";

import { TrendingDown, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import { formatRupiah } from "@/lib/currency";

export type BarChartDatum = {
  id: string;
  label: string;
  subLabel?: string;
  fullDateLabel: string;
  value: number;
  secondaryCount?: number;
  deltaValue?: number;
  isToday?: boolean;
};

function formatCompactRupiah(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs === 0) return "Rp 0";
  if (abs < 1_000) {
    return `${sign}Rp ${Math.round(abs).toLocaleString("id-ID")}`;
  }
  if (abs < 1_000_000) {
    const rb = abs / 1_000;
    const formatted =
      rb < 100 && Math.abs(rb - Math.round(rb)) >= 0.05
        ? rb.toFixed(1).replace(".", ",")
        : Math.round(rb).toLocaleString("id-ID");
    return `${sign}Rp ${formatted} rb`;
  }
  if (abs < 1_000_000_000) {
    const jt = abs / 1_000_000;
    const formatted =
      Math.abs(jt - Math.round(jt)) >= 0.05
        ? jt.toFixed(1).replace(".", ",")
        : Math.round(jt).toLocaleString("id-ID");
    return `${sign}Rp ${formatted} jt`;
  }
  const ml = abs / 1_000_000_000;
  return `${sign}Rp ${ml.toFixed(1).replace(".", ",")} M`;
}

function computeNiceCeiling(rawMax: number): number {
  if (rawMax <= 0) return 100_000;
  const magnitude = 10 ** Math.floor(Math.log10(rawMax));
  const normalized = rawMax / magnitude;
  const steps = [1, 2, 4, 5, 6, 8, 10];
  const step = steps.find((s) => s >= normalized) ?? 10;
  return Math.max(4_000, step * magnitude);
}

export function InteractiveBarChart({
  mode,
  data,
  emptyMessage = "Belum ada data untuk ditampilkan pada periode ini.",
}: {
  mode: "sales" | "inventory";
  data: BarChartDatum[];
  emptyMessage?: string;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const stats = useMemo(() => {
    if (data.length === 0) {
      return {
        totalValue: 0,
        totalTrx: 0,
        avgValue: 0,
        avgPerTrx: 0,
        peakIdx: -1,
        peakValue: 0,
        niceMax: 100_000,
        periodDelta: 0,
      };
    }

    let totalValue = 0;
    let totalTrx = 0;
    let peakIdx = 0;
    let peakValue = data[0].value;

    for (let i = 0; i < data.length; i++) {
      const item = data[i];
      totalValue += item.value;
      totalTrx += item.secondaryCount ?? 0;
      if (item.value > peakValue) {
        peakValue = item.value;
        peakIdx = i;
      }
    }

    const avgValue = totalValue / data.length;
    const avgPerTrx = totalTrx > 0 ? totalValue / totalTrx : 0;
    const niceMax = computeNiceCeiling(peakValue);
    const periodDelta =
      data.length > 1 ? data[data.length - 1].value - data[0].value : 0;

    return {
      totalValue,
      totalTrx,
      avgValue,
      avgPerTrx,
      peakIdx: peakValue > 0 ? peakIdx : -1,
      peakValue,
      niceMax,
      periodDelta,
    };
  }, [data]);

  if (data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-[12px] border border-dashed border-border bg-surface-subtle/60 px-4 text-center text-xs text-muted-foreground">
        {emptyMessage}
      </div>
    );
  }

  const ticks = [
    stats.niceMax,
    stats.niceMax * 0.75,
    stats.niceMax * 0.5,
    stats.niceMax * 0.25,
    0,
  ];
  const avgPct =
    stats.avgValue > 0 && stats.avgValue < stats.niceMax
      ? Math.max(4, Math.min(96, (stats.avgValue / stats.niceMax) * 100))
      : null;

  const isCompactMode = data.length <= 10;
  const isDenseMode = data.length > 14;
  const peakDatum = stats.peakIdx >= 0 ? data[stats.peakIdx] : null;
  const latestDatum = data[data.length - 1];
  const firstDatum = data[0];
  const activeDatum = activeIdx !== null ? data[activeIdx] ?? null : null;

  const barWidthClass =
    data.length <= 8
      ? "max-w-[44px]"
      : data.length <= 16
        ? "max-w-[28px]"
        : "max-w-[20px]";

  const desktopTooltipAlign =
    activeIdx === null
      ? ""
      : activeIdx < Math.ceil(data.length / 3)
        ? "sm:left-2"
        : activeIdx >= Math.floor((data.length * 2) / 3)
          ? "sm:right-2"
          : "sm:left-1/2 sm:-translate-x-1/2";

  const activeIsPeak =
    activeIdx !== null && activeIdx === stats.peakIdx && (activeDatum?.value ?? 0) > 0;
  const activeVsAvgPct =
    activeDatum && stats.avgValue > 0
      ? Math.round(((activeDatum.value - stats.avgValue) / stats.avgValue) * 100)
      : 0;
  const activeAvgTicket =
    activeDatum?.secondaryCount && activeDatum.secondaryCount > 0
      ? activeDatum.value / activeDatum.secondaryCount
      : 0;

  return (
    <div className="min-w-0 space-y-4">
      {/* 1. Ringkasan Kontekstual 3 Kolom */}
      <div className="grid min-w-0 gap-2.5 rounded-[12px] border border-border bg-surface-subtle/80 p-3 sm:grid-cols-3">
        {mode === "sales" ? (
          <>
            <div className="min-w-0 rounded-[9px] bg-surface px-3 py-2 shadow-[0_1px_2px_rgb(16_18_35/0.02)] ring-1 ring-border/70">
              <p className="truncate text-[11px] font-medium text-muted-foreground">
                Total Omzet ({data.length} Hari)
              </p>
              <p className="mt-0.5 text-sm font-bold tabular-nums text-heading">
                {formatRupiah(stats.totalValue)}
              </p>
              <p className="mt-0.5 text-[11px] tabular-nums text-quiet">
                {stats.totalTrx.toLocaleString("id-ID")} struk non-void
              </p>
            </div>

            <div className="min-w-0 rounded-[9px] bg-surface px-3 py-2 shadow-[0_1px_2px_rgb(16_18_35/0.02)] ring-1 ring-border/70">
              <p className="truncate text-[11px] font-medium text-muted-foreground">
                Rata-rata Harian
              </p>
              <p className="mt-0.5 text-sm font-bold tabular-nums text-heading">
                {formatRupiah(Math.round(stats.avgValue))}
              </p>
              <p className="mt-0.5 text-[11px] tabular-nums text-quiet">
                {stats.totalTrx > 0
                  ? `${formatRupiah(Math.round(stats.avgPerTrx))} / transaksi`
                  : "Belum ada transaksi"}
              </p>
            </div>

            <div className="min-w-0 rounded-[9px] bg-surface px-3 py-2 shadow-[0_1px_2px_rgb(16_18_35/0.02)] ring-1 ring-border/70">
              <p className="truncate text-[11px] font-medium text-muted-foreground">
                Puncak Penjualan
              </p>
              <p className="mt-0.5 text-sm font-bold tabular-nums text-primary">
                {peakDatum ? formatRupiah(peakDatum.value) : "Rp 0"}
              </p>
              <p className="mt-0.5 truncate text-[11px] tabular-nums text-quiet">
                {peakDatum
                  ? `${peakDatum.label}${peakDatum.subLabel ? ` (${peakDatum.subLabel})` : ""} · ${peakDatum.secondaryCount ?? 0} trx`
                  : "Belum ada puncak harian"}
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="min-w-0 rounded-[9px] bg-surface px-3 py-2 shadow-[0_1px_2px_rgb(16_18_35/0.02)] ring-1 ring-border/70">
              <p className="truncate text-[11px] font-medium text-muted-foreground">
                Nilai Stok Terakhir
              </p>
              <p className="mt-0.5 text-sm font-bold tabular-nums text-heading">
                {formatRupiah(latestDatum.value)}
              </p>
              <p className="mt-0.5 truncate text-[11px] tabular-nums text-quiet">
                Posisi {latestDatum.fullDateLabel}
              </p>
            </div>

            <div className="min-w-0 rounded-[9px] bg-surface px-3 py-2 shadow-[0_1px_2px_rgb(16_18_35/0.02)] ring-1 ring-border/70">
              <p className="truncate text-[11px] font-medium text-muted-foreground">
                Rata-rata Nilai Stok
              </p>
              <p className="mt-0.5 text-sm font-bold tabular-nums text-heading">
                {formatRupiah(Math.round(stats.avgValue))}
              </p>
              <p className="mt-0.5 truncate text-[11px] tabular-nums text-quiet">
                Rentang {firstDatum.label} &ndash; {latestDatum.label} ({data.length} hari)
              </p>
            </div>

            <div className="min-w-0 rounded-[9px] bg-surface px-3 py-2 shadow-[0_1px_2px_rgb(16_18_35/0.02)] ring-1 ring-border/70">
              <p className="truncate text-[11px] font-medium text-muted-foreground">
                Perubahan Periode
              </p>
              <p
                className={`mt-0.5 flex items-center gap-1 text-sm font-bold tabular-nums ${
                  stats.periodDelta > 0
                    ? "text-emerald-700"
                    : stats.periodDelta < 0
                      ? "text-rose-700"
                      : "text-heading"
                }`}
              >
                {stats.periodDelta > 0 ? (
                  <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : stats.periodDelta < 0 ? (
                  <TrendingDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : null}
                <span>
                  {stats.periodDelta > 0 ? "+" : ""}
                  {formatRupiah(Math.round(stats.periodDelta))}
                </span>
              </p>
              <p className="mt-0.5 truncate text-[11px] tabular-nums text-quiet">
                Puncak: {peakDatum ? `${formatCompactRupiah(peakDatum.value)} (${peakDatum.label})` : "-"}
              </p>
            </div>
          </>
        )}
      </div>

      {/* 2. Kanvas Grafik Batang dengan Sumbu Y, Garis Grid, Garis Rata-rata, & Tooltip */}
      <div
        className="flex min-w-0 gap-2 sm:gap-3"
        onMouseLeave={() => setActiveIdx(null)}
      >
        {/* Sumbu Y (Skala Rupiah) */}
        <div
          aria-hidden="true"
          className="flex h-52 w-[54px] shrink-0 flex-col justify-between pb-0.5 pt-6 text-right font-mono text-[10px] leading-none tabular-nums text-quiet sm:w-[70px]"
        >
          {ticks.map((tick, i) => (
            <span key={i} className="block truncate">
              {formatCompactRupiah(tick)}
            </span>
          ))}
        </div>

        {/* Area Plot */}
        <div className="min-w-0 flex-1 overflow-x-auto pb-1">
          <div className={isDenseMode ? "min-w-[520px] sm:min-w-0" : "w-full"}>
            {/* Plot Area */}
            <div className="relative h-52 pt-6">
              {/* Garis bantu horizontal */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 top-6 flex flex-col justify-between"
              >
                {[0, 1, 2, 3].map((lineIdx) => (
                  <div
                    key={lineIdx}
                    className="w-full border-t border-dashed border-border/80"
                  />
                ))}
                <div className="w-full border-b border-border-strong" />
              </div>

              {/* Garis Referensi Rata-rata (bersih tanpa badge bertumpuk) */}
              {avgPct !== null && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 top-6"
                >
                  <div
                    style={{ bottom: `${avgPct}%` }}
                    className="absolute inset-x-0 border-t-[1.5px] border-dashed border-primary/55"
                  />
                </div>
              )}

              {/* Tooltip Melayang Responsif (selalu muat di 390px maupun 1440px) */}
              {activeDatum && (
                <div
                  role="tooltip"
                  className={`pointer-events-none absolute inset-x-1 top-0 z-30 mx-auto max-w-[236px] rounded-[11px] border border-slab-border bg-slab px-3 py-2.5 text-left text-slab-ink shadow-[0_14px_32px_-8px_rgba(20,17,34,0.52)] sm:inset-x-auto sm:mx-0 sm:w-52 ${desktopTooltipAlign}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] font-semibold text-slab-muted">
                      {activeDatum.fullDateLabel}
                    </span>
                    {activeIsPeak ? (
                      <span className="shrink-0 rounded-full bg-primary/30 px-1.5 py-0.5 text-[9.5px] font-bold text-[#c4b5fd]">
                        Tertinggi
                      </span>
                    ) : activeDatum.isToday ? (
                      <span className="shrink-0 rounded-full bg-emerald-500/25 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-200">
                        Hari ini
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-1 text-sm font-bold tabular-nums text-white">
                    {formatRupiah(activeDatum.value)}
                  </p>

                  <div className="mt-1.5 space-y-0.5 border-t border-slab-border pt-1.5 text-[10.5px] tabular-nums">
                    {mode === "sales" ? (
                      <>
                        <div className="flex items-center justify-between text-slab-muted">
                          <span>Transaksi</span>
                          <span className="font-semibold text-white">
                            {activeDatum.secondaryCount ?? 0} struk
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-slab-muted">
                          <span>Rata-rata / struk</span>
                          <span className="font-semibold text-white">
                            {activeAvgTicket > 0
                              ? formatRupiah(Math.round(activeAvgTicket))
                              : "-"}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-between text-slab-muted">
                        <span>Perubahan hari ini</span>
                        <span
                          className={`font-semibold ${
                            (activeDatum.deltaValue ?? 0) > 0
                              ? "text-emerald-300"
                              : (activeDatum.deltaValue ?? 0) < 0
                                ? "text-rose-300"
                                : "text-white"
                          }`}
                        >
                          {(activeDatum.deltaValue ?? 0) > 0 ? "+" : ""}
                          {formatRupiah(activeDatum.deltaValue ?? 0)}
                        </span>
                      </div>
                    )}

                    {stats.avgValue > 0 && (
                      <div className="flex items-center justify-between text-slab-muted">
                        <span>Vs rata-rata</span>
                        <span
                          className={`font-semibold ${
                            activeVsAvgPct >= 0 ? "text-emerald-300" : "text-amber-300"
                          }`}
                        >
                          {activeVsAvgPct >= 0 ? "+" : ""}
                          {activeVsAvgPct}%
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Kolom Batang */}
              <div
                className="relative z-10 flex h-full items-end gap-1 sm:gap-2"
                role="list"
                aria-label={
                  mode === "sales"
                    ? "Grafik tren penjualan harian"
                    : "Grafik nilai stok harian"
                }
              >
                {data.map((item, idx) => {
                  const pct =
                    item.value > 0
                      ? Math.max(4, Math.min(100, (item.value / stats.niceMax) * 100))
                      : 0;
                  const isPeak = idx === stats.peakIdx && item.value > 0;
                  const isActive = activeIdx === idx;
                  const isDimmed = activeIdx !== null && !isActive;

                  const showInlineDesktop =
                    isActive ||
                    (isCompactMode && item.value > 0) ||
                    (isPeak && data.length <= 20);
                  const showInlineMobile = isActive || isPeak;

                  const ariaSummary =
                    mode === "sales"
                      ? `${item.fullDateLabel}: ${formatRupiah(item.value)}, ${item.secondaryCount ?? 0} transaksi`
                      : `${item.fullDateLabel}: nilai stok ${formatRupiah(item.value)}, delta ${formatRupiah(item.deltaValue ?? 0)}`;

                  return (
                    <div
                      key={item.id}
                      role="listitem"
                      className={`group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end transition-opacity duration-150 ${
                        isDimmed ? "opacity-45" : "opacity-100"
                      }`}
                    >
                      <button
                        type="button"
                        onPointerEnter={(e) => {
                          if (e.pointerType === "mouse") setActiveIdx(idx);
                        }}
                        onFocus={() => setActiveIdx(idx)}
                        onClick={() =>
                          setActiveIdx((prev) => (prev === idx ? null : idx))
                        }
                        aria-label={ariaSummary}
                        className={`relative flex h-full w-full cursor-pointer flex-col items-center justify-end rounded-t-lg px-0.5 focus:outline-none ${
                          isActive ? "bg-primary/[0.06]" : ""
                        }`}
                      >
                        {/* Label Nilai di Atas Batang (sembunyikan non-puncak di layar <640px agar muat 390px) */}
                        {showInlineDesktop && (
                          <span
                            className={`mb-1 max-w-full truncate font-mono text-[10px] font-bold leading-none tabular-nums ${
                              showInlineMobile ? "block" : "hidden sm:block"
                            } ${
                              isPeak || isActive
                                ? "text-primary"
                                : "text-foreground-secondary"
                            }`}
                          >
                            {formatCompactRupiah(item.value)}
                          </span>
                        )}

                        {/* Batang Grafik */}
                        {item.value > 0 ? (
                          <div
                            style={{ height: `${pct}%` }}
                            className={`w-full ${barWidthClass} rounded-t-[6px] transition-all duration-200 ${
                              isPeak
                                ? "bg-gradient-to-t from-[#4920C9] via-[#673DE6] to-[#8C6BFF] shadow-[0_8px_16px_-6px_rgba(103,61,230,0.55)] ring-1 ring-[#673DE6]/35"
                                : item.isToday
                                  ? "bg-gradient-to-t from-[#5A30DA] to-[#A187FC] ring-1 ring-primary/35"
                                  : "bg-gradient-to-t from-[#673DE6]/85 to-[#9D82FB] group-hover:from-[#562ED4] group-hover:to-[#8C6BFF]"
                            }`}
                          />
                        ) : (
                          <div
                            className={`h-[3px] w-full ${barWidthClass} rounded-full bg-border-strong`}
                          />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Label Sumbu X (Hari / Tanggal + Frekuensi Transaksi) */}
            <div className="mt-2 flex items-start gap-1 sm:gap-2">
              {data.map((item, idx) => {
                const isActive = activeIdx === idx;
                const hideDenseLabel =
                  isDenseMode &&
                  idx % 2 === 1 &&
                  idx !== data.length - 1 &&
                  !isActive;

                return (
                  <div
                    key={item.id}
                    className={`min-w-0 flex-1 text-center leading-tight ${
                      hideDenseLabel ? "opacity-0 sm:opacity-100" : ""
                    }`}
                  >
                    <p
                      className={`truncate text-[10.5px] sm:text-[11px] ${
                        item.isToday || isActive
                          ? "font-bold text-primary"
                          : "font-semibold text-foreground-secondary"
                      }`}
                    >
                      {item.label}
                    </p>
                    {item.subLabel && (
                      <p className="truncate font-mono text-[9.5px] tabular-nums text-quiet sm:text-[10px]">
                        {item.subLabel}
                      </p>
                    )}
                    {isCompactMode && mode === "sales" && (
                      <p className="mt-0.5 truncate font-mono text-[9.5px] font-medium tabular-nums text-muted-foreground sm:text-[10px]">
                        {item.secondaryCount ?? 0} trx
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Legenda & Detail Fokus Baris Bawah */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/80 pt-2.5 text-[11px] text-muted-foreground">
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-gradient-to-t from-[#673DE6]/85 to-[#9D82FB]" />
            <span>{mode === "sales" ? "Omzet Harian" : "Nilai Stok"}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-gradient-to-t from-[#4920C9] to-[#8C6BFF] ring-1 ring-primary/40" />
            <span>Tertinggi</span>
          </span>
          {avgPct !== null && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 border-t-2 border-dashed border-primary/70" />
              <span>
                Rata-rata ({formatCompactRupiah(stats.avgValue)})
              </span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-primary" />
            <span>Hari Ini</span>
          </span>
        </div>

        <span className="font-medium tabular-nums text-quiet">
          {activeDatum
            ? `${activeDatum.fullDateLabel}: ${formatRupiah(activeDatum.value)}${
                mode === "sales"
                  ? ` (${activeDatum.secondaryCount ?? 0} trx)`
                  : ""
              }`
            : "Arahkan kursor / ketuk batang untuk detail"}
        </span>
      </div>
    </div>
  );
}
