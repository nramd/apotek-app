import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Clock3,
  Package,
  Pill,
  Plus,
  Receipt,
  ShoppingCart,
  Stethoscope,
  Users,
} from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { getPageApotekContext } from "@/lib/apotek-context";
import { formatRupiah } from "@/lib/currency";
import { getDashboardSummary } from "@/server/products/queries";

const DONUT_COLORS = [
  "#177a52",
  "#43b581",
  "#78c9a3",
  "#d97706",
  "#0284c7",
  "#e11d48",
  "#64748b",
];

function buildDonutGradientStops(
  breakdown: { count: number }[],
  total: number,
): string[] {
  const stops: string[] = [];
  let cursor = 0;
  for (let idx = 0; idx < breakdown.length; idx++) {
    const start = cursor;
    const pct = (breakdown[idx].count / total) * 100;
    cursor += pct;
    const color = DONUT_COLORS[idx % DONUT_COLORS.length];
    stops.push(`${color} ${start.toFixed(2)}% ${cursor.toFixed(2)}%`);
  }
  return stops;
}

async function DashboardContent() {
  await connection();
  const ctx = await getPageApotekContext();
  const summary = await getDashboardSummary(ctx);

  const topKpis = [
    {
      label: "Omzet Penjualan Hari Ini",
      value: formatRupiah(summary.todayRevenue),
      sub: `${summary.todaySalesCount} transaksi selesai`,
      href: "/penjualan",
      icon: Receipt,
      iconBox: "bg-emerald-50 text-emerald-700 border-emerald-100",
    },
    {
      label: "Stok Menipis / Kosong",
      value: String(summary.lowStockCount),
      sub: "Di bawah batas minimum",
      href: "/master/produk?stock=low",
      icon: AlertTriangle,
      iconBox:
        summary.lowStockCount > 0
          ? "bg-amber-50 text-amber-700 border-amber-100"
          : "bg-slate-50 text-slate-600 border-slate-200",
    },
    {
      label: "Batch ED <= 90 Hari",
      value: String(summary.expiringLotsCount),
      sub: "Lot aktif perlu prioritas FEFO",
      href: "/laporan?tab=stok-ed",
      icon: Clock3,
      iconBox:
        summary.expiringLotsCount > 0
          ? "bg-rose-50 text-rose-700 border-rose-100"
          : "bg-slate-50 text-slate-600 border-slate-200",
    },
    {
      label: "Antrean Resep Terbuka",
      value: String(summary.openPrescriptionsCount),
      sub: "Menunggu tebus di Kasir POS",
      href: "/resep?status=OPEN",
      icon: Pill,
      iconBox: "bg-sky-50 text-sky-700 border-sky-100",
    },
  ];

  const maxDailyCount = Math.max(
    1,
    ...summary.salesLast7Days.map((d) => d.count),
  );

  const totalProductsForDonut = Math.max(
    1,
    summary.productClassBreakdown.reduce((acc, item) => acc + item.count, 0),
  );

  const donutGradientStops = buildDonutGradientStops(
    summary.productClassBreakdown,
    totalProductsForDonut,
  );

  const dbCards = [
    {
      label: "Database Pelanggan (EMR)",
      value: summary.customerCount,
      href: "/master/kontak?tab=pasien",
      icon: Users,
      iconBox: "bg-emerald-50 text-emerald-700 border-emerald-100",
    },
    {
      label: "Database Supplier / PBF",
      value: summary.supplierCount,
      href: "/master/kontak?tab=supplier",
      icon: Building2,
      iconBox: "bg-amber-50 text-amber-700 border-amber-100",
    },
    {
      label: "Database Produk & Obat",
      value: summary.activeProducts,
      href: "/master/produk",
      icon: Package,
      iconBox: "bg-sky-50 text-sky-700 border-sky-100",
    },
    {
      label: "Database Dokter (SIP)",
      value: summary.physicianCount,
      href: "/master/kontak?tab=dokter",
      icon: Stethoscope,
      iconBox: "bg-rose-50 text-rose-700 border-rose-100",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Section 1: Ringkasan Penjualan & Stok */}
      <section className="space-y-3">
        <h2 className="text-xs font-bold tracking-wide text-heading">
          - Ringkasan Operasional &amp; Penjualan
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {topKpis.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.label}
                href={card.href}
                className="erp-card group flex items-center gap-3 p-3.5 transition-all hover:-translate-y-0.5 hover:border-primary/40"
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${card.iconBox}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium leading-snug text-slate-500">
                    {card.label}
                  </p>
                  <p className="mt-0.5 text-lg font-bold leading-tight tabular-nums text-slate-900">
                    {card.value}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                    {card.sub}
                  </p>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 self-start text-slate-300 transition-colors group-hover:text-primary"
                  aria-hidden="true"
                />
              </Link>
            );
          })}
        </div>
      </section>

      {/* Section 2: Analisis Toko */}
      <section className="space-y-3">
        <h2 className="text-xs font-bold tracking-wide text-heading">
          - Analisis Toko
        </h2>
        <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
          {/* Bar Chart: Frekuensi Penjualan 7 Hari Terakhir */}
          <div className="erp-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  Frekuensi Penjualan 7 Hari Terakhir
                </h3>
                <p className="text-[11px] text-slate-500">
                  Jumlah struk penjualan valid (non-void) per hari WIB
                </p>
              </div>
              <div className="inline-flex items-center gap-2 text-[11px] font-medium text-slate-600">
                <span className="h-2.5 w-6 rounded-xs bg-[#43b581]" />
                <span>Jumlah Transaksi</span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-7 items-end gap-3 border-b border-slate-100 pb-2 pt-4">
              {summary.salesLast7Days.map((day) => {
                const heightPct =
                  day.count > 0 ? Math.max(14, (day.count / maxDailyCount) * 100) : 4;
                return (
                  <div
                    key={day.date}
                    className="flex flex-col items-center gap-2"
                  >
                    <span className="text-[11px] font-bold tabular-nums text-slate-700">
                      {day.count}
                    </span>
                    <div className="flex h-36 w-full items-end justify-center rounded-t-md bg-slate-50/70 px-1">
                      <div
                        title={`${day.dayLabel} (${day.date}): ${day.count} trx · ${formatRupiah(day.revenue)}`}
                        style={{ height: `${heightPct}%` }}
                        className={`w-full max-w-[44px] rounded-t-lg transition-all ${
                          day.count > 0 ? "bg-[#43b581]" : "bg-slate-200"
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 grid grid-cols-7 gap-3 text-center">
              {summary.salesLast7Days.map((day) => (
                <div key={day.date} className="leading-tight">
                  <p className="text-[11px] font-semibold text-slate-600">
                    {day.dayLabel}
                  </p>
                  <p className="font-mono text-[10px] text-slate-400">
                    {day.date.slice(5)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Donut Chart: Tipe / Golongan Produk */}
          <div className="erp-card flex flex-col justify-between p-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  Komposisi Golongan Produk
                </h3>
                <p className="text-[11px] text-slate-500">
                  Distribusi katalog aktif ({summary.activeProducts} item)
                </p>
              </div>
              <Link
                href="/master/produk"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Lihat Semua
              </Link>
            </div>

            {summary.productClassBreakdown.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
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
                  <div className="flex h-20 w-20 flex-col items-center justify-center rounded-full bg-white shadow-inner">
                    <span className="text-lg font-bold tabular-nums text-slate-900">
                      {summary.activeProducts}
                    </span>
                    <span className="text-[10px] font-medium text-slate-400">
                      Produk
                    </span>
                  </div>
                </div>

                <ul className="min-w-[160px] flex-1 space-y-1.5 text-xs">
                  {summary.productClassBreakdown.map((item, idx) => {
                    const pct = Math.round(
                      (item.count / totalProductsForDonut) * 100,
                    );
                    const color = DONUT_COLORS[idx % DONUT_COLORS.length];
                    return (
                      <li
                        key={item.classification}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="flex items-center gap-2 text-slate-700">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-xs"
                            style={{ backgroundColor: color }}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span className="font-semibold tabular-nums text-slate-900">
                          {item.count}{" "}
                          <span className="text-[10px] font-normal text-slate-400">
                            ({pct}%)
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
              <span>Pantau kepatuhan SIPNAP &amp; golongan obat</span>
              <Link
                href="/laporan?tab=sipnap"
                className="font-semibold text-heading hover:underline"
              >
                Buka SIPNAP →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Database Apotek */}
      <section className="space-y-3">
        <h2 className="text-xs font-bold tracking-wide text-heading">
          - Database Apotek
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {dbCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.label}
                href={card.href}
                className="erp-card group flex items-center gap-3 p-3.5 transition-all hover:-translate-y-0.5 hover:border-chrome/40"
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${card.iconBox}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium leading-snug text-slate-500">
                    {card.label}
                  </p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-slate-900">
                    {card.value}
                  </p>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 self-start text-slate-300 transition-colors group-hover:text-heading"
                  aria-hidden="true"
                />
              </Link>
            );
          })}
        </div>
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
            className="erp-card h-24 animate-pulse p-4"
          />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <div className="erp-card h-64 animate-pulse p-5" />
        <div className="erp-card h-64 animate-pulse p-5" />
      </div>
    </div>
  );
}

export default function OperasionalHomePage() {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-heading">
            Dashboard Umum
          </h1>
          <p className="text-xs text-slate-500">
            Ringkasan operasional apotek, status stok FEFO, penjualan harian, dan database klinik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/kasir"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-primary-hover"
          >
            <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
            Buka Kasir POS
          </Link>
          <Link
            href="/pembelian/baru"
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Terima Faktur
          </Link>
          <Link
            href="/master/produk/baru"
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Produk Baru
          </Link>
          <Link
            href="/master/kontak/baru?tab=pasien"
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Registrasi Pasien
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
