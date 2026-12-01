import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { getInventoryDashboard } from "@/server/dashboards/queries";

async function InventoryDashboardLoader({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const sp = await searchParamsPromise;
  const rawDays = Number(sp.days || 14);
  const days = [7, 14, 30].includes(rawDays) ? rawDays : 14;

  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "INVENTORY_MUTATE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="INVENTORY_MUTATE" />;
  }
  const data = await getInventoryDashboard(ctx, days);

  const maxVal = Math.max(
    1,
    ...data.dailyValueTrend.map((d) => Number(d.stockValue)),
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <p className="text-slate-600">
          Valuasi persediaan dihitung dari saldo lot aktif &times; HPP aktual batch FEFO.
        </p>
        <div className="flex items-center gap-1.5">
          {[7, 14, 30].map((opt) => (
            <Link
              key={opt}
              href={`/dashboard/persediaan?days=${opt}`}
              className={`inline-flex h-8 items-center rounded-lg px-3 text-xs font-semibold transition-colors ${
                days === opt
                  ? "bg-primary text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {opt} Hari
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">Nilai Aset Stok Saat Ini</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-heading">
            {formatRupiah(data.kpis.currentStockValue)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {data.kpis.activeSkuCount} SKU aktif terdaftar
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">SKU Stok Menipis / Kosong</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-amber-700">
            {data.kpis.lowStockSkuCount} SKU
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            <Link href="/analisis/defecta" className="text-primary hover:underline">
              Buka Analisis Defecta &rarr;
            </Link>
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">
            Nilai Risiko ED &le; 90 Hari ({data.kpis.expiring90DaysLotCount} lot)
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-rose-700">
            {formatRupiah(data.kpis.expiring90DaysValue)}
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">Kerugian Pemusnahan (30 Hari)</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {formatRupiah(data.kpis.disposalLoss30Days)}
          </p>
        </div>
      </div>

      <section className="erp-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-heading">
              Grafik Nilai Stok Harian ({data.days} Hari Terakhir)
            </h2>
            <p className="text-[11px] text-slate-500">
              Rekonstruksi historis dari saldo lot saat ini dan mutasi HPP harian
            </p>
          </div>
          <Link
            href="/laporan?tab=kartu-stok"
            className="text-xs font-semibold text-primary hover:underline"
          >
            Buka Kartu Stok &rarr;
          </Link>
        </div>
        <div className="flex h-48 items-end gap-1.5 border-b border-slate-100 pt-4 pb-2">
          {data.dailyValueTrend.map((d) => {
            const val = Number(d.stockValue);
            const pct = val > 0 ? Math.max(8, Math.round((val / maxVal) * 100)) : 2;
            return (
              <div
                key={d.date}
                className="flex flex-1 flex-col items-center justify-end gap-1 h-full"
                title={`${d.date}: ${formatRupiah(d.stockValue)} (Delta: ${formatRupiah(d.valueDelta)})`}
              >
                <div className="w-full max-w-[34px] flex-1 flex items-end rounded-md bg-slate-100/70 p-0.5">
                  <div
                    className={`w-full rounded-sm ${
                      val > 0 ? "bg-emerald-600" : "bg-slate-200"
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="font-mono text-[9px] text-slate-500">
                  {d.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.5fr]">
        <section className="erp-card overflow-hidden">
          <div className="border-b border-slate-100 bg-surface-subtle px-4 py-2.5">
            <h2 className="text-sm font-bold text-heading">
              Nilai Aset per Gudang
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-white text-left text-[11px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Gudang</th>
                  <th className="px-3 py-2 text-right">Lot Aktif</th>
                  <th className="px-3 py-2 text-right">Nilai Stok</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {data.warehouseValues.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-3 py-8 text-center text-slate-400">
                      Belum ada stok aktif di gudang.
                    </td>
                  </tr>
                ) : (
                  data.warehouseValues.map((w) => (
                    <tr key={w.warehouseId}>
                      <td className="px-3 py-2 font-semibold text-slate-900">
                        {w.warehouseName}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                        {w.lotCount} lot
                      </td>
                      <td className="px-3 py-2 text-right font-bold tabular-nums text-heading">
                        {formatRupiah(w.stockValue)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="erp-card overflow-hidden">
          <div className="border-b border-slate-100 bg-surface-subtle px-4 py-2.5">
            <h2 className="text-sm font-bold text-heading">
              Top 10 Produk Bernilai Stok Tertinggi
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-white text-left text-[11px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Produk</th>
                  <th className="px-3 py-2 text-right">Stok Tersisa</th>
                  <th className="px-3 py-2 text-right">Nilai Stok (HPP)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {data.topValueProducts.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-3 py-8 text-center text-slate-400">
                      Belum ada produk aktif.
                    </td>
                  </tr>
                ) : (
                  data.topValueProducts.map((p) => (
                    <tr key={p.productId}>
                      <td className="px-3 py-2 font-semibold text-slate-900">
                        <Link
                          href={`/master/produk/${p.productId}`}
                          className="hover:text-primary"
                        >
                          {p.productName}
                        </Link>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                        {formatIndonesianNumber(p.qtyBase, 0)} {p.unitLabel}
                      </td>
                      <td className="px-3 py-2 text-right font-bold tabular-nums text-heading">
                        {formatRupiah(p.stockValue)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function DashboardPersediaanPage(
  props: PageProps<"/dashboard/persediaan">,
) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Dashboard Persediaan &amp; Nilai Stok
        </h1>
        <p className="text-xs text-slate-500">
          Valuasi persediaan harian berdasarkan HPP batch FEFO, sebaran antar gudang, serta risiko kedaluwarsa.
        </p>
      </div>
      <DashboardNav active="persediaan" />
      <Suspense fallback={<TableSkeleton rows={6} />}>
        <InventoryDashboardLoader searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
