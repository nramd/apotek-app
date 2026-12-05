import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { getReportPeriodPresets } from "@/lib/pharmacy-semantics";
import { getSalesDashboard } from "@/server/dashboards/queries";

async function SalesDashboardLoader({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const sp = await searchParamsPromise;
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const defaultFrom = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(
    new Date(
      new Date(`${todayStr}T00:00:00.000+07:00`).getTime() - 13 * 86_400_000,
    ),
  );

  const from =
    typeof sp.from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.from)
      ? sp.from
      : defaultFrom;
  const to =
    typeof sp.to === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.to)
      ? sp.to
      : todayStr;

  const ctx = await getPageApotekContext();
  const data = await getSalesDashboard(ctx, from, to);
  const presets = getReportPeriodPresets(todayStr);

  const maxRev = Math.max(
    1,
    ...data.dailyTrend.map((d) => Number(d.revenue)),
  );

  return (
    <div className="space-y-5">
      <div className="erp-card flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-medium text-muted-foreground">Periode:</span>
          {presets.map((p) => {
            const active = p.from === from && p.to === to;
            return (
              <Link
                key={p.id}
                href={`/dashboard/penjualan?from=${p.from}&to=${p.to}`}
                className={`inline-flex h-7 items-center rounded-md px-2.5 font-semibold transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground"
                    : "border border-border-strong bg-surface-subtle text-foreground-secondary hover:bg-muted"
                }`}
              >
                {p.label}
              </Link>
            );
          })}
        </div>

        <form className="flex flex-wrap items-center gap-2" method="get">
          <input
            type="date"
            name="from"
            defaultValue={from}
            aria-label="Tanggal mulai"
            className="h-8 rounded-lg border border-border-strong bg-surface px-2 text-xs tabular-nums text-foreground"
          />
          <span className="text-quiet">s/d</span>
          <input
            type="date"
            name="to"
            defaultValue={to}
            aria-label="Tanggal selesai"
            className="h-8 rounded-lg border border-border-strong bg-surface px-2 text-xs tabular-nums text-foreground"
          />
          <button
            type="submit"
            className="h-8.5 cursor-pointer rounded-[10px] bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            Terapkan
          </button>
        </form>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[14px] bg-slab p-5 text-slab-ink shadow-[0_8px_24px_-12px_rgba(20,17,34,0.35)]">
          <p className="text-[11px] font-medium text-slab-muted">
            Total Omzet ({data.kpis.totalTransactions} struk)
          </p>
          <p className="mt-1.5 text-2xl font-bold leading-tight tabular-nums text-white">
            {formatRupiah(data.kpis.totalRevenue)}
          </p>
          <p className="mt-2 text-[11px] tabular-nums text-emerald-300">
            Rata-rata/struk: {formatRupiah(data.kpis.avgOrderValue)}
          </p>
        </div>
        <div className="erp-card p-5">
          <p className="text-[11px] font-medium text-muted-foreground">
            Laba Kotor (FEFO)
          </p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-status-success">
            {formatRupiah(data.kpis.grossProfit)}
          </p>
          <p className="mt-2 text-[11px] tabular-nums text-muted-foreground">
            Margin kotor: {data.kpis.marginPercent}%
          </p>
        </div>
        <div className="erp-card p-5">
          <p className="text-[11px] font-medium text-muted-foreground">
            Total HPP Aktual
          </p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-heading">
            {formatRupiah(data.kpis.totalCogs)}
          </p>
        </div>
        <div className="erp-card p-5">
          <p className="text-[11px] font-medium text-muted-foreground">
            Total Diskon &amp; Voucher
          </p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-status-warning">
            {formatRupiah(data.kpis.totalDiscountAndVoucher)}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <section className="erp-card space-y-3 p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-heading">
                Tren Omzet Penjualan Harian
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Struk penjualan non-void per hari (WIB)
              </p>
            </div>
            <Link
              href={`/laporan?tab=penjualan&from=${from}&to=${to}`}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Lihat Laporan &rarr;
            </Link>
          </div>
          <div className="flex h-44 items-end gap-1.5 border-b border-border pb-2 pt-4">
            {data.dailyTrend.map((d) => {
              const rev = Number(d.revenue);
              const pct =
                rev > 0 ? Math.max(8, Math.round((rev / maxRev) * 100)) : 2;
              return (
                <div
                  key={d.date}
                  className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                  title={`${d.date}: ${formatRupiah(d.revenue)} (${d.transactions} trx)`}
                >
                  <div className="flex w-full max-w-[32px] flex-1 items-end rounded-md bg-muted p-0.5">
                    <div
                      className={`w-full rounded-xs ${
                        rev > 0 ? "bg-primary" : "bg-border-strong"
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

        <section className="erp-card space-y-3 p-5">
          <h2 className="text-sm font-bold text-heading">
            Komposisi Metode Pembayaran
          </h2>
          {data.paymentBreakdown.length === 0 ? (
            <p className="py-10 text-center text-xs text-quiet">
              Belum ada pembayaran pada periode ini.
            </p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {data.paymentBreakdown.map((pm) => (
                <div key={pm.channelId} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground-secondary">
                      {pm.label}
                    </span>
                    <span className="font-bold tabular-nums text-foreground">
                      {formatRupiah(pm.amount)} ({pm.sharePercent}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{
                        width: `${Math.min(100, Math.max(3, Number(pm.sharePercent)))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="erp-card overflow-hidden">
          <div className="provenance-band flex items-center justify-between px-4 py-3">
            <h2 className="text-sm font-bold text-heading">
              Top 10 Produk Terlaris (Omzet)
            </h2>
            <Link
              href="/analisis/pareto"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Analisis Pareto &rarr;
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-xs">
              <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase text-muted-foreground">
                <tr>
                  <th className="px-3.5 py-2.5">Produk</th>
                  <th className="px-3.5 py-2.5 text-right">Qty</th>
                  <th className="px-3.5 py-2.5 text-right">Omzet</th>
                  <th className="px-3.5 py-2.5 text-right">Laba Kotor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.topProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-3.5 py-8 text-center text-quiet"
                    >
                      Belum ada penjualan item pada periode ini.
                    </td>
                  </tr>
                ) : (
                  data.topProducts.map((p) => (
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
                      <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums text-foreground">
                        {formatRupiah(p.revenue)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums text-status-success">
                        {formatRupiah(p.grossProfit)}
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
              Top 10 Pelanggan / Pasien
            </h2>
            <Link
              href="/penjualan"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Semua Transaksi &rarr;
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-xs">
              <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase text-muted-foreground">
                <tr>
                  <th className="px-3.5 py-2.5">Pelanggan</th>
                  <th className="px-3.5 py-2.5 text-right">Transaksi</th>
                  <th className="px-3.5 py-2.5 text-right">Total Belanja</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.topCustomers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-3.5 py-8 text-center text-quiet"
                    >
                      Belum ada transaksi pada periode ini.
                    </td>
                  </tr>
                ) : (
                  data.topCustomers.map((c, i) => (
                    <tr
                      key={`${c.customerId ?? "walkin"}-${i}`}
                      className="hover:bg-surface-subtle"
                    >
                      <td className="px-3.5 py-2.5 font-semibold text-foreground">
                        {c.customerName}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-muted-foreground">
                        {c.transactions}x
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-foreground">
                        {formatRupiah(c.totalSpent)}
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

export default function DashboardPenjualanPage(
  props: PageProps<"/dashboard/penjualan">,
) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
            Dashboard Penjualan
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Pantau omzet harian, margin laba kotor FEFO, kanal pembayaran, serta peringkat produk &amp; pasien.
          </p>
        </div>

        <Link
          href="/kasir"
          className="inline-flex h-9.5 items-center rounded-[10px] bg-primary px-4 text-[13px] font-semibold text-primary-foreground shadow-[0_1px_2px_rgba(103,61,230,0.2)] transition-colors hover:bg-primary-hover"
        >
          Buka Kasir POS
        </Link>
      </div>
      <DashboardNav active="penjualan" />
      <Suspense fallback={<TableSkeleton rows={6} />}>
        <SalesDashboardLoader searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
