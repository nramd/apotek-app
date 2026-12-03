import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { AccessDenied } from "@/components/layout/access-denied";
import { TableSkeleton } from "@/components/ui/table-shell";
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
    return (
      <AccessDenied
        role={ctx.user.role}
        requiredPermission="INVENTORY_MUTATE"
      />
    );
  }
  const data = await getInventoryDashboard(ctx, days);

  const maxVal = Math.max(
    1,
    ...data.dailyValueTrend.map((d) => Number(d.stockValue)),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#dfe3e0] bg-[#fafbfa] px-3.5 py-2.5 text-xs">
        <p className="text-[#4d5d55]">
          Valuasi persediaan dihitung dari saldo lot aktif &times; HPP aktual batch FEFO.
        </p>
        <div className="inline-flex rounded-lg border border-[#dfe3e0] bg-[#eef1ef] p-0.5">
          {[7, 14, 30].map((opt) => (
            <Link
              key={opt}
              href={`/dashboard/persediaan?days=${opt}`}
              className={`inline-flex h-7 items-center rounded-md px-3 text-xs font-semibold transition-colors ${
                days === opt
                  ? "bg-[#177a52] text-[#fafbfa]"
                  : "text-[#4d5d55] hover:text-[#15221c]"
              }`}
            >
              {opt} Hari
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl bg-[#15221c] p-4 text-[#fafbfa]">
          <p className="text-[11px] font-medium text-[#b9cbc1]">
            Nilai Aset Stok Saat Ini
          </p>
          <p className="mt-1 text-[22px] font-bold leading-tight tabular-nums text-emerald-300">
            {formatRupiah(data.kpis.currentStockValue)}
          </p>
          <p className="mt-1 text-[11px] tabular-nums text-[#b9cbc1]">
            {data.kpis.activeSkuCount} SKU aktif terdaftar
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <div>
            <p className="text-[11px] font-medium text-amber-900">
              SKU Defecta / Stok Menipis
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-amber-800">
              {data.kpis.lowStockSkuCount} SKU
            </p>
          </div>
          <Link
            href="/analisis/defecta"
            className="mt-2 inline-flex text-[11px] font-semibold text-amber-950 hover:underline"
          >
            Buat PO di Defecta &rarr;
          </Link>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-rose-200 bg-rose-50/70 p-4">
          <div>
            <p className="text-[11px] font-medium text-rose-900">
              Nilai Risiko ED &le; 90 Hari ({data.kpis.expiring90DaysLotCount} lot)
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-rose-700">
              {formatRupiah(data.kpis.expiring90DaysValue)}
            </p>
          </div>
          <Link
            href="/persediaan/kadaluarsa"
            className="mt-2 inline-flex text-[11px] font-semibold text-rose-900 hover:underline"
          >
            Kelola &amp; Musnahkan ED &rarr;
          </Link>
        </div>

        <div className="rounded-xl border border-[#dfe3e0] bg-[#fafbfa] p-4">
          <p className="text-[11px] font-medium text-[#4d5d55]">
            Kerugian Pemusnahan (30 Hari)
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-[#15221c]">
            {formatRupiah(data.kpis.disposalLoss30Days)}
          </p>
        </div>
      </div>

      <section className="space-y-3 rounded-xl border border-[#dfe3e0] bg-[#fafbfa] p-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#15221c]">
              Grafik Nilai Stok Harian ({data.days} Hari Terakhir)
            </h2>
            <p className="text-[11px] text-[#4d5d55]">
              Rekonstruksi historis dari saldo lot saat ini dan mutasi HPP harian
            </p>
          </div>
          <Link
            href="/laporan?tab=kartu-stok"
            className="text-xs font-semibold text-[#177a52] hover:underline"
          >
            Buka Kartu Stok &rarr;
          </Link>
        </div>
        <div className="flex h-48 items-end gap-1.5 border-b border-[#dfe3e0] pb-2 pt-4">
          {data.dailyValueTrend.map((d) => {
            const val = Number(d.stockValue);
            const pct =
              val > 0 ? Math.max(8, Math.round((val / maxVal) * 100)) : 2;
            return (
              <div
                key={d.date}
                className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                title={`${d.date}: ${formatRupiah(d.stockValue)} (Delta: ${formatRupiah(d.valueDelta)})`}
              >
                <div className="flex w-full max-w-[34px] flex-1 items-end rounded-md bg-[#eef1ef] p-0.5">
                  <div
                    className={`w-full rounded-xs ${
                      val > 0 ? "bg-[#177a52]" : "bg-[#cfd6d2]"
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="font-mono text-[10px] tabular-nums text-[#5b6b63]">
                  {d.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.5fr]">
        <section className="overflow-hidden rounded-xl border border-[#dfe3e0] bg-[#fafbfa]">
          <div className="border-b border-[#dfe3e0] bg-[#f3f5f3] px-4 py-2.5">
            <h2 className="text-sm font-bold text-[#15221c]">
              Nilai Aset per Gudang
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#dfe3e0] text-xs">
              <thead className="bg-[#f7f8f7] text-left text-[11px] font-bold uppercase text-[#4d5d55]">
                <tr>
                  <th className="px-3 py-2">Gudang</th>
                  <th className="px-3 py-2 text-right">Lot Aktif</th>
                  <th className="px-3 py-2 text-right">Nilai Stok</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dfe3e0]">
                {data.warehouseValues.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-3 py-8 text-center text-[#5b6b63]"
                    >
                      Belum ada stok aktif di gudang.
                    </td>
                  </tr>
                ) : (
                  data.warehouseValues.map((w) => (
                    <tr key={w.warehouseId} className="hover:bg-[#f7f8f7]">
                      <td className="px-3 py-2 font-semibold text-[#15221c]">
                        {w.warehouseName}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-[#4d5d55]">
                        {w.lotCount} lot
                      </td>
                      <td className="px-3 py-2 text-right font-bold tabular-nums text-[#15221c]">
                        {formatRupiah(w.stockValue)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-[#dfe3e0] bg-[#fafbfa]">
          <div className="flex items-center justify-between border-b border-[#dfe3e0] bg-[#f3f5f3] px-4 py-2.5">
            <h2 className="text-sm font-bold text-[#15221c]">
              Top 10 Produk Bernilai Stok Tertinggi
            </h2>
            <Link
              href="/master/produk"
              className="text-xs font-semibold text-[#177a52] hover:underline"
            >
              Master Obat &rarr;
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#dfe3e0] text-xs">
              <thead className="bg-[#f7f8f7] text-left text-[11px] font-bold uppercase text-[#4d5d55]">
                <tr>
                  <th className="px-3 py-2">Produk</th>
                  <th className="px-3 py-2 text-right">Stok Tersisa</th>
                  <th className="px-3 py-2 text-right">Nilai Stok (HPP)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dfe3e0]">
                {data.topValueProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-3 py-8 text-center text-[#5b6b63]"
                    >
                      Belum ada produk aktif.
                    </td>
                  </tr>
                ) : (
                  data.topValueProducts.map((p) => (
                    <tr key={p.productId} className="hover:bg-[#f7f8f7]">
                      <td className="px-3 py-2 font-semibold text-[#15221c]">
                        <Link
                          href={`/master/produk/${p.productId}`}
                          className="hover:text-[#177a52]"
                        >
                          {p.productName}
                        </Link>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-[#4d5d55]">
                        {formatIndonesianNumber(p.qtyBase, 0)} {p.unitLabel}
                      </td>
                      <td className="px-3 py-2 text-right font-bold tabular-nums text-[#15221c]">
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-[#15221c]">
            Dashboard Persediaan &amp; Nilai Stok
          </h1>
          <p className="text-xs text-[#4d5d55]">
            Valuasi persediaan harian berdasarkan HPP batch FEFO, sebaran antar gudang, serta risiko kedaluwarsa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/analisis/defecta"
            className="inline-flex h-9 items-center rounded-lg border border-[#cfd6d2] bg-[#fafbfa] px-3 text-xs font-semibold text-[#15221c] hover:bg-[#eef1ef]"
          >
            Analisis Defecta
          </Link>
          <Link
            href="/persediaan/kadaluarsa"
            className="inline-flex h-9 items-center rounded-lg bg-[#177a52] px-3.5 text-xs font-semibold text-[#fafbfa] hover:bg-[#126140]"
          >
            Kelola Stok ED
          </Link>
        </div>
      </div>
      <DashboardNav active="persediaan" />
      <Suspense fallback={<TableSkeleton rows={6} />}>
        <InventoryDashboardLoader searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
