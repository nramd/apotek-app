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
  BIASA: "#177a52",
  BEBAS_TERBATAS: "#0369a1",
  KERAS: "#be123c",
  PSIKOTROPIKA: "#7e22ce",
  NARKOTIKA: "#b91c1c",
  ALKES: "#4d5d55",
  LAINNYA: "#64748b",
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
    <div className="space-y-5">
      {/* 4 KPI Operasional Utama: Omzet, Margin, Transaksi, Aset Stok */}
      <section aria-label="KPI Operasional Utama" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          href="/dashboard/penjualan"
          className="group flex flex-col justify-between rounded-xl bg-[#15221c] p-4 text-[#fafbfa] transition-colors hover:bg-[#21342b]"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#b9cbc1]">
            <span>Omzet Penjualan (Bulan Ini)</span>
            <ArrowRight
              className="h-3.5 w-3.5 text-[#b9cbc1] transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2 text-[22px] font-bold leading-tight tabular-nums text-emerald-300">
            {formatRupiah(summary.monthRevenue)}
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-[#21342b] pt-2 text-[11px] tabular-nums text-[#b9cbc1]">
            <span>Hari ini: {formatRupiah(summary.todayRevenue)}</span>
            <span>{summary.todaySalesCount} struk</span>
          </div>
        </Link>

        <Link
          href="/laporan?tab=laba-rugi"
          className="group flex flex-col justify-between rounded-xl border border-[#dfe3e0] bg-[#fafbfa] p-4 transition-colors hover:border-[#cfd6d2] hover:bg-[#f7f8f7]"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#4d5d55]">
            <span>Margin &amp; Laba Kotor (FEFO)</span>
            <ArrowRight
              className="h-3.5 w-3.5 text-[#5b6b63] transition-transform group-hover:translate-x-0.5 group-hover:text-[#177a52]"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2 flex items-baseline gap-2 tabular-nums">
            <span className="text-[22px] font-bold leading-tight text-[#177a52]">
              {summary.monthMarginPercent}%
            </span>
            <span className="text-xs font-semibold text-[#15221c]">
              {formatRupiah(summary.monthGrossProfit)}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-[#dfe3e0] pt-2 text-[11px] tabular-nums text-[#4d5d55]">
            <span>Hari ini: {summary.todayMarginPercent}%</span>
            <span>Laba {formatRupiah(summary.todayGrossProfit)}</span>
          </div>
        </Link>

        <div className="flex flex-col justify-between rounded-xl border border-[#dfe3e0] bg-[#fafbfa] p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#4d5d55]">
            <span>Transaksi &amp; Antrean Resep</span>
            <Link
              href="/penjualan"
              className="text-[#177a52] hover:underline"
            >
              Riwayat &rarr;
            </Link>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2 tabular-nums">
            <span className="text-[22px] font-bold leading-tight text-[#15221c]">
              {summary.monthSalesCount} struk
            </span>
            <span className="text-[11px] font-medium text-[#4d5d55]">
              Avg {formatRupiah(summary.monthAvgOrderValue)}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-[#dfe3e0] pt-2 text-[11px] text-[#4d5d55]">
            <span className="inline-flex items-center gap-1">
              <Pill className="h-3 w-3 text-[#0369a1]" aria-hidden="true" />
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
          className="group flex flex-col justify-between rounded-xl border border-[#dfe3e0] bg-[#fafbfa] p-4 transition-colors hover:border-[#cfd6d2] hover:bg-[#f7f8f7]"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#4d5d55]">
            <span>Nilai Aset Stok (HPP FEFO)</span>
            <ArrowRight
              className="h-3.5 w-3.5 text-[#5b6b63] transition-transform group-hover:translate-x-0.5 group-hover:text-[#177a52]"
              aria-hidden="true"
            />
          </div>
          <div className="mt-2 text-[22px] font-bold leading-tight tabular-nums text-[#15221c]">
            {formatRupiah(summary.totalStockAssetValue)}
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-[#dfe3e0] pt-2 text-[11px] tabular-nums text-[#4d5d55]">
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
        <div className="rounded-xl border border-[#dfe3e0] bg-[#fafbfa] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#15221c]">
                Tren Penjualan 7 Hari Terakhir
              </h2>
              <p className="text-[11px] text-[#4d5d55]">
                Perbandingan omzet &amp; frekuensi transaksi non-void harian (WIB)
              </p>
            </div>
            <Link
              href="/dashboard/penjualan"
              className="text-xs font-semibold text-[#177a52] hover:underline"
            >
              Analisis Penjualan &rarr;
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-7 items-end gap-2.5 border-b border-[#dfe3e0] pb-2 pt-3">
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
                  <span className="text-[11px] font-bold tabular-nums text-[#15221c]">
                    {day.count} trx
                  </span>
                  <div className="flex h-36 w-full items-end justify-center rounded-md bg-[#eef1ef] px-1">
                    <div
                      title={`${day.dayLabel} (${day.date}): ${day.count} trx · ${formatRupiah(day.revenue)}`}
                      style={{ height: `${heightPct}%` }}
                      className={`w-full max-w-[42px] rounded-t-md transition-all ${
                        day.count > 0 ? "bg-[#177a52]" : "bg-[#cfd6d2]"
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
                <p className="text-[11px] font-semibold text-[#3f4f47]">
                  {day.dayLabel}
                </p>
                <p className="font-mono text-[10px] tabular-nums text-[#5b6b63]">
                  {day.date.slice(5)}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-[#dfe3e0] bg-[#fafbfa] p-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#15221c]">
                Komposisi Golongan Obat
              </h2>
              <p className="text-[11px] text-[#4d5d55]">
                Distribusi katalog aktif ({summary.activeProducts} SKU)
              </p>
            </div>
            <Link
              href="/master/produk"
              className="text-xs font-semibold text-[#177a52] hover:underline"
            >
              Master Obat
            </Link>
          </div>

          {summary.productClassBreakdown.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#5b6b63]">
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
                <div className="flex h-20 w-20 flex-col items-center justify-center rounded-full bg-[#fafbfa] border border-[#dfe3e0]">
                  <span className="text-lg font-bold tabular-nums text-[#15221c]">
                    {summary.activeProducts}
                  </span>
                  <span className="text-[10px] font-medium text-[#5b6b63]">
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
                    CLASS_CHART_COLOR[item.classification] ?? "#64748b";
                  return (
                    <li
                      key={item.classification}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="flex items-center gap-2 text-[#3f4f47]">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-xs"
                          style={{ backgroundColor: color }}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span className="font-semibold tabular-nums text-[#15221c]">
                        {item.count}{" "}
                        <span className="text-[10px] font-normal text-[#5b6b63]">
                          ({pct}%)
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-[#dfe3e0] pt-3 text-[11px] text-[#4d5d55]">
            <span>Pelaporan Narkotika &amp; Psikotropika</span>
            <Link
              href="/laporan?tab=sipnap"
              className="font-semibold text-[#177a52] hover:underline"
            >
              Buka SIPNAP &rarr;
            </Link>
          </div>
        </div>
      </section>

      {/* Strip Direktori Ringkas */}
      <section
        aria-label="Direktori Master & Pengadaan"
        className="grid gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-5"
      >
        {directoryItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className="flex items-center justify-between rounded-xl border border-[#dfe3e0] bg-[#fafbfa] px-3.5 py-2.5 transition-colors hover:border-[#cfd6d2] hover:bg-[#f7f8f7]"
            >
              <span className="inline-flex items-center gap-2 font-medium text-[#4d5d55]">
                <Icon className="h-3.5 w-3.5 text-[#177a52]" aria-hidden="true" />
                {item.label}
              </span>
              <span className="font-bold tabular-nums text-[#15221c]">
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
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-xl border border-[#dfe3e0] bg-[#fafbfa]"
          />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-64 animate-pulse rounded-xl border border-[#dfe3e0] bg-[#fafbfa]" />
        <div className="h-64 animate-pulse rounded-xl border border-[#dfe3e0] bg-[#fafbfa]" />
      </div>
    </div>
  );
}

export default function OperasionalHomePage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-[#15221c]">
            Dashboard Operasional Apotek
          </h1>
          <p className="text-xs text-[#4d5d55]">
            Pantau omzet, margin FEFO, aset stok, peringatan obat defecta &amp; ED, lalu eksekusi modul terkait dalam satu klik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/kasir"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#177a52] px-3.5 text-xs font-semibold text-[#fafbfa] transition-colors hover:bg-[#126140]"
          >
            <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
            Buka Kasir POS
          </Link>
          <Link
            href="/pembelian/baru"
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#cfd6d2] bg-[#fafbfa] px-3 text-xs font-semibold text-[#15221c] transition-colors hover:bg-[#eef1ef]"
          >
            <Plus className="h-3.5 w-3.5 text-[#177a52]" aria-hidden="true" />
            Terima Faktur PBF
          </Link>
          <Link
            href="/resep/baru"
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#cfd6d2] bg-[#fafbfa] px-3 text-xs font-semibold text-[#15221c] transition-colors hover:bg-[#eef1ef]"
          >
            <Pill className="h-3.5 w-3.5 text-[#177a52]" aria-hidden="true" />
            Input Resep
          </Link>
          <Link
            href="/laporan?tab=laba-rugi"
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#cfd6d2] bg-[#fafbfa] px-3 text-xs font-semibold text-[#15221c] transition-colors hover:bg-[#eef1ef]"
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
