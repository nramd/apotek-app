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
    <div className="space-y-5">
      <div className="erp-card flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
        <p className="text-muted-foreground">
          Valuasi persediaan dihitung dari saldo lot aktif &times; HPP aktual batch FEFO.
        </p>
        <div className="inline-flex rounded-[10px] border border-border bg-muted p-0.5">
          {[7, 14, 30].map((opt) => (
            <Link
              key={opt}
              href={`/dashboard/persediaan?days=${opt}`}
              className={`inline-flex h-7 items-center rounded-lg px-3 text-xs font-semibold transition-colors ${
                days === opt
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {opt} Hari
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[14px] bg-slab p-5 text-slab-ink shadow-[0_8px_24px_-12px_rgba(20,17,34,0.35)]">
          <p className="text-[11px] font-medium text-slab-muted">
            Nilai Aset Stok Saat Ini
          </p>
          <p className="mt-1.5 text-2xl font-bold leading-tight tabular-nums text-white">
            {formatRupiah(data.kpis.currentStockValue)}
          </p>
          <p className="mt-2 text-[11px] tabular-nums text-emerald-300">
            {data.kpis.activeSkuCount} SKU aktif terdaftar
          </p>
        </div>

        <div className="erp-card flex flex-col justify-between border-amber-200 bg-status-warning-soft/55 p-5">
          <div>
            <p className="text-[11px] font-medium text-amber-900">
              SKU Defecta / Stok Menipis
            </p>
            <p className="mt-1.5 text-xl font-bold tabular-nums text-status-warning">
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

        <div className="erp-card flex flex-col justify-between border-rose-200 bg-status-danger-soft/55 p-5">
          <div>
            <p className="text-[11px] font-medium text-rose-900">
              Nilai Risiko ED &le; 90 Hari ({data.kpis.expiring90DaysLotCount} lot)
            </p>
            <p className="mt-1.5 text-xl font-bold tabular-nums text-status-danger">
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

        <div className="erp-card p-5">
          <p className="text-[11px] font-medium text-muted-foreground">
            Kerugian Pemusnahan (30 Hari)
          </p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-heading">
            {formatRupiah(data.kpis.disposalLoss30Days)}
          </p>
        </div>
      </div>

      <section className="erp-card space-y-3 p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-heading">
              Grafik Nilai Stok Harian ({data.days} Hari Terakhir)
            </h2>
            <p className="text-[11px] text-muted-foreground">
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
        <div className="flex h-48 items-end gap-1.5 border-b border-border pb-2 pt-4">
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
                <div className="flex w-full max-w-[34px] flex-1 items-end rounded-md bg-muted p-0.5">
                  <div
                    className={`w-full rounded-xs ${
                      val > 0 ? "bg-primary" : "bg-border-strong"
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="font-mono text-[10px] tabular-nums text-quiet">
                  {d.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.5fr]">
        <section className="erp-card overflow-hidden">
          <div className="provenance-band px-4 py-3">
            <h2 className="text-sm font-bold text-heading">
              Nilai Aset per Gudang
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-xs">
              <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase text-muted-foreground">
                <tr>
                  <th className="px-3.5 py-2.5">Gudang</th>
                  <th className="px-3.5 py-2.5 text-right">Lot Aktif</th>
                  <th className="px-3.5 py-2.5 text-right">Nilai Stok</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.warehouseValues.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-3.5 py-8 text-center text-quiet"
                    >
                      Belum ada stok aktif di gudang.
                    </td>
                  </tr>
                ) : (
                  data.warehouseValues.map((w) => (
                    <tr key={w.warehouseId} className="hover:bg-surface-subtle">
                      <td className="px-3.5 py-2.5 font-semibold text-foreground">
                        {w.warehouseName}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-muted-foreground">
                        {w.lotCount} lot
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-foreground">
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
          <div className="provenance-band flex items-center justify-between px-4 py-3">
            <h2 className="text-sm font-bold text-heading">
              Top 10 Produk Bernilai Stok Tertinggi
            </h2>
            <Link
              href="/master/produk"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Master Obat &rarr;
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-xs">
              <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase text-muted-foreground">
                <tr>
                  <th className="px-3.5 py-2.5">Produk</th>
                  <th className="px-3.5 py-2.5 text-right">Stok Tersisa</th>
                  <th className="px-3.5 py-2.5 text-right">Nilai Stok (HPP)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.topValueProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-3.5 py-8 text-center text-quiet"
                    >
                      Belum ada produk aktif.
                    </td>
                  </tr>
                ) : (
                  data.topValueProducts.map((p) => (
                    <tr key={p.productId} className="hover:bg-surface-subtle">
                      <td className="px-3.5 py-2.5 font-semibold text-foreground">
                        <Link
                          href={`/master/produk/${p.productId}`}
                          className="hover:text-primary"
                        >
                          {p.productName}
                        </Link>
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-muted-foreground">
                        {formatIndonesianNumber(p.qtyBase, 0)} {p.unitLabel}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-foreground">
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
            Dashboard Persediaan &amp; Nilai Stok
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Valuasi persediaan harian berdasarkan HPP batch FEFO, sebaran antar gudang, serta risiko kedaluwarsa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/analisis/defecta"
            className="inline-flex h-9.5 items-center rounded-[10px] border border-border-strong bg-surface px-3.5 text-[13px] font-semibold text-foreground hover:bg-surface-subtle"
          >
            Analisis Defecta
          </Link>
          <Link
            href="/persediaan/kadaluarsa"
            className="inline-flex h-9.5 items-center rounded-[10px] bg-primary px-4 text-[13px] font-semibold text-primary-foreground shadow-[0_1px_2px_rgba(103,61,230,0.2)] hover:bg-primary-hover"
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
