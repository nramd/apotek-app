import type { DrugClassification } from "@prisma/client";
import {
  ArrowRight,
  Building2,
  FileSpreadsheet,
  Package,
  Pill,
  Plus,
  ShoppingCart,
  Stethoscope,
  Users,
} from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CriticalAlertsPanel } from "@/components/dashboard/critical-alerts-panel";
import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { Badge } from "@/components/ui/badge";
import { getPageApotekContext } from "@/lib/apotek-context";
import { formatRupiah } from "@/lib/currency";
import { getDashboardSummary } from "@/server/products/queries";

const CLASS_CHART_COLOR: Record<DrugClassification, string> = {
  BIASA: "#16803c",
  BEBAS_TERBATAS: "#0369a1",
  KERAS: "#dc2626",
  PSIKOTROPIKA: "#6d28d9",
  NARKOTIKA: "#991b1b",
  ALKES: "#646980",
  LAINNYA: "#94a3b8",
};

function buildDonutGradientStops(
  breakdown: { classification: DrugClassification; count: number }[],
  total: number,
): string[] {
  const stops: string[] = [];
  let cursor = 0;
  for (const item of breakdown) {
    const start = cursor;
    const pct = (item.count / total) * 100;
    cursor += pct;
    const color = CLASS_CHART_COLOR[item.classification] ?? "#64748b";
    stops.push(`${color} ${start.toFixed(2)}% ${cursor.toFixed(2)}%`);
  }
  return stops;
}

async function DashboardContent() {
  await connection();
  const ctx = await getPageApotekContext();
  const summary = await getDashboardSummary(ctx);

  const maxDailyRev = Math.max(
    1,
    ...summary.salesLast7Days.map((d) => Number(d.revenue)),
  );
  const totalProductsForDonut = Math.max(
    1,
    summary.productClassBreakdown.reduce((acc, item) => acc + item.count, 0),
  );
  const donutGradientStops = buildDonutGradientStops(
    summary.productClassBreakdown,
    totalProductsForDonut,
  );

  const directoryItems = [
    {
      label: "Produk & Obat",
      count: summary.activeProducts,
      href: "/master/produk",
      icon: Package,
    },
    {
      label: "Pelanggan (EMR)",
      count: summary.customerCount,
      href: "/master/kontak?tab=pasien",
      icon: Users,
    },
    {
      label: "Supplier / PBF",
      count: summary.supplierCount,
      href: "/master/kontak?tab=supplier",
      icon: Building2,
    },
    {
      label: "Dokter (SIP)",
      count: summary.physicianCount,
      href: "/master/kontak?tab=dokter",
      icon: Stethoscope,
    },
    {
      label: "PO Menunggu Terima",
      count: summary.openPoCount,
      href: "/pembelian/pesanan",
      icon: FileSpreadsheet,
    },
  ];

  return (
    <div className="space-y-6">
      {/* 4 KPI Operasional Utama: Omzet, Margin, Transaksi, Aset Stok */}
      <section aria-label="KPI Operasional Utama" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          href="/dashboard/penjualan"
          className="group flex flex-col justify-between rounded-[14px] bg-slab p-5 text-slab-ink shadow-[0_8px_24px_-12px_rgba(20,17,34,0.35)] ring-1 ring-white/[0.06] transition-colors hover:bg-slab-elevated"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold text-slab-muted">
            <span>Omzet Penjualan (Bulan Ini)</span>
            <ArrowRight
              className="h-3.5 w-3.5 text-slab-muted transition-transform group-hover:translate-x-0.5 group-hover:text-white"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2.5 text-2xl font-bold leading-tight tracking-tight tabular-nums text-white">
            {formatRupiah(summary.monthRevenue)}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-slab-border pt-2.5 text-[11px] tabular-nums text-slab-muted">
            <span className="font-medium text-emerald-300">Hari ini: {formatRupiah(summary.todayRevenue)}</span>
            <span>{summary.todaySalesCount} struk</span>
          </div>
        </Link>

        <Link
          href="/laporan?tab=laba-rugi"
          className="erp-card group flex flex-col justify-between p-5 transition-colors hover:border-border-strong hover:bg-surface-subtle"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
            <span>Margin &amp; Laba Kotor (FEFO)</span>
            <ArrowRight
              className="h-3.5 w-3.5 text-quiet transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-bold leading-tight tracking-tight text-status-success">
              {summary.monthMarginPercent}%
            </span>
            <span className="text-xs font-semibold text-foreground">
              {formatRupiah(summary.monthGrossProfit)}
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-[11px] tabular-nums text-muted-foreground">
            <span>Hari ini: {summary.todayMarginPercent}%</span>
            <span>Laba {formatRupiah(summary.todayGrossProfit)}</span>
          </div>
        </Link>

        <div className="erp-card flex flex-col justify-between p-5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-muted-foreground">
            <span>Transaksi &amp; Antrean Resep</span>
            <Link
              href="/penjualan"
              className="shrink-0 whitespace-nowrap font-semibold text-primary hover:underline"
            >
              Riwayat &rarr;
            </Link>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between gap-2 tabular-nums">
            <span className="text-2xl font-bold leading-tight tracking-tight text-heading">
              {summary.monthSalesCount} struk
            </span>
            <span className="text-[11px] font-medium text-muted-foreground">
              Avg {formatRupiah(summary.monthAvgOrderValue)}
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Pill className="h-3 w-3 text-status-info" aria-hidden="true" />
              Resep terbuka:
            </span>
            <Link href="/resep?status=OPEN">
              <Badge tone={summary.openPrescriptionsCount > 0 ? "sky" : "slate"}>
                {summary.openPrescriptionsCount} antrean
              </Badge>
            </Link>
          </div>
        </div>

        <Link
          href="/dashboard/persediaan"
          className="erp-card group flex flex-col justify-between p-5 transition-colors hover:border-border-strong hover:bg-surface-subtle"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
            <span>Nilai Aset Stok (HPP FEFO)</span>
            <ArrowRight
              className="h-3.5 w-3.5 text-quiet transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2.5 text-2xl font-bold leading-tight tracking-tight tabular-nums text-heading">
            {formatRupiah(summary.totalStockAssetValue)}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-[11px] tabular-nums text-muted-foreground">
            <span>{summary.activeProducts} SKU aktif</span>
            <span>{summary.activeBatchCount} batch aktif</span>
          </div>
        </Link>
      </section>

      {/* Panel Peringatan Kritis: Defecta & Batch ED */}
      <CriticalAlertsPanel
        defectaItems={summary.criticalDefectaItems}
        lowStockTotalCount={summary.lowStockCount}
        expiringBatches={summary.expiringBatchItems}
        expiringTotalCount={summary.expiringLotsCount}
        expiringValue={summary.expiring90DaysValue}
        openPoCount={summary.openPoCount}
      />

      {/* Tren Penjualan 7 Hari & Komposisi Golongan Obat */}
      <section className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <div className="erp-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-heading">
                Tren Penjualan 7 Hari Terakhir
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Perbandingan omzet &amp; frekuensi transaksi non-void harian (WIB)
              </p>
            </div>
            <Link
              href="/dashboard/penjualan"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Analisis Penjualan &rarr;
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-7 items-end gap-2.5 border-b border-border pb-2.5 pt-3">
            {summary.salesLast7Days.map((day) => {
              const revNum = Number(day.revenue);
              const heightPct =
                revNum > 0
                  ? Math.max(14, Math.round((revNum / maxDailyRev) * 100))
                  : day.count > 0
                    ? 14
                    : 4;
              return (
                <div
                  key={day.date}
                  className="flex flex-col items-center gap-1.5"
                >
                  <span className="text-[11px] font-bold tabular-nums text-foreground">
                    {day.count} trx
                  </span>
                  <div className="flex h-36 w-full items-end justify-center rounded-md bg-muted px-1">
                    <div
                      title={`${day.dayLabel} (${day.date}): ${day.count} trx · ${formatRupiah(day.revenue)}`}
                      style={{ height: `${heightPct}%` }}
                      className={`w-full max-w-[42px] rounded-t-md transition-all ${
                        day.count > 0 ? "bg-primary hover:bg-primary-hover" : "bg-border-strong"
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-2 grid grid-cols-7 gap-2.5 text-center">
            {summary.salesLast7Days.map((day) => (
              <div key={day.date} className="leading-tight">
                <p className="text-[11px] font-semibold text-foreground-secondary">
                  {day.dayLabel}
                </p>
                <p className="font-mono text-[10px] tabular-nums text-quiet">
                  {day.date.slice(5)}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="erp-card flex flex-col justify-between p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-heading">
                Komposisi Golongan Obat
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Distribusi katalog aktif ({summary.activeProducts} SKU)
              </p>
            </div>
            <Link
              href="/master/produk"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Master Obat
            </Link>
          </div>

          {summary.productClassBreakdown.length === 0 ? (
            <div className="py-10 text-center text-xs text-quiet">
              Belum ada data produk aktif.
            </div>
          ) : (
            <div className="my-4 flex flex-wrap items-center justify-around gap-4">
              <div
                className="relative flex h-32 w-32 shrink-0 items-center justify-center rounded-full"
                style={{
                  background: `conic-gradient(${donutGradientStops.join(", ")})`,
                }}
                role="img"
                aria-label="Diagram donat komposisi golongan produk"
              >
                <div className="flex h-20 w-20 flex-col items-center justify-center rounded-full border border-border bg-surface">
                  <span className="text-lg font-bold tabular-nums text-heading">
                    {summary.activeProducts}
                  </span>
                  <span className="text-[10px] font-medium text-quiet">
                    Produk
                  </span>
                </div>
              </div>

              <ul className="min-w-[160px] flex-1 space-y-1.5 text-xs">
                {summary.productClassBreakdown.map((item) => {
                  const pct = Math.round(
                    (item.count / totalProductsForDonut) * 100,
                  );
                  const color =
                    CLASS_CHART_COLOR[item.classification] ?? "#8c877d";
                  return (
                    <li
                      key={item.classification}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="flex items-center gap-2 text-foreground-secondary">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-xs"
                          style={{ backgroundColor: color }}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span className="font-semibold tabular-nums text-foreground">
                        {item.count}{" "}
                        <span className="text-[10px] font-normal text-quiet">
                          ({pct}%)
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-border pt-3 text-[11px] text-muted-foreground">
            <span>Pelaporan Narkotika &amp; Psikotropika</span>
            <Link
              href="/laporan?tab=sipnap"
              className="font-semibold text-primary hover:underline"
            >
              Buka SIPNAP &rarr;
            </Link>
          </div>
        </div>
      </section>

      {/* Strip Direktori Ringkas */}
      <section
        aria-label="Direktori Master & Pengadaan"
        className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-5"
      >
        {directoryItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className="erp-card flex items-center justify-between px-4 py-3 transition-colors hover:border-border-strong hover:bg-surface-subtle"
            >
              <span className="inline-flex items-center gap-2 font-medium text-muted-foreground">
                <Icon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                {item.label}
              </span>
              <span className="font-bold tabular-nums text-heading">
                {item.count}
              </span>
            </Link>
          );
        })}
      </section>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="erp-card h-28 animate-pulse"
          />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="erp-card h-64 animate-pulse" />
        <div className="erp-card h-64 animate-pulse" />
      </div>
    </div>
  );
}

export default function OperasionalHomePage() {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
            Dashboard Operasional Apotek
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Pantau omzet, margin FEFO, aset stok, peringatan obat defecta &amp; ED, lalu eksekusi modul terkait dalam satu klik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/kasir"
            className="inline-flex h-9.5 items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-semibold text-primary-foreground shadow-[0_1px_2px_rgba(103,61,230,0.2)] transition-colors hover:bg-primary-hover"
          >
            <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
            Buka Kasir POS
          </Link>
          <Link
            href="/pembelian/baru"
            className="inline-flex h-9.5 items-center gap-1.5 rounded-[10px] border border-border-strong bg-surface px-3.5 text-[13px] font-semibold text-primary transition-colors hover:border-primary-border hover:bg-primary-soft/50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Terima Faktur PBF
          </Link>
          <Link
            href="/resep/baru"
            className="inline-flex h-9.5 items-center gap-1.5 rounded-[10px] border border-border-strong bg-surface px-3.5 text-[13px] font-semibold text-foreground transition-colors hover:bg-surface-subtle"
          >
            <Pill className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Input Resep
          </Link>
          <Link
            href="/laporan?tab=laba-rugi"
            className="inline-flex h-9.5 items-center gap-1 rounded-[10px] border border-border-strong bg-surface px-3.5 text-[13px] font-semibold text-foreground transition-colors hover:bg-surface-subtle"
          >
            Laporan Keuangan
          </Link>
        </div>
      </div>

      <DashboardNav active="umum" />

      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}
