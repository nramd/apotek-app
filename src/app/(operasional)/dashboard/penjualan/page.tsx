import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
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

  const maxRev = Math.max(
    1,
    ...data.dailyTrend.map((d) => Number(d.revenue)),
  );

  return (
    <div className="space-y-5">
      <form className="flex flex-wrap items-center justify-between gap-2 text-xs" method="get">
        <p className="text-slate-600">
          Periode analisis: <strong className="text-slate-900">{from}</strong> s/d{" "}
          <strong className="text-slate-900">{to}</strong>
        </p>
        <div className="flex items-center gap-2">
          <input
            type="date"
            name="from"
            defaultValue={from}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs"
          />
          <span className="text-slate-400">s/d</span>
          <input
            type="date"
            name="to"
            defaultValue={to}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs"
          />
          <button
            type="submit"
            className="h-8 cursor-pointer rounded-lg bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            Terapkan
          </button>
        </div>
      </form>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">
            Total Omzet ({data.kpis.totalTransactions} struk)
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-heading">
            {formatRupiah(data.kpis.totalRevenue)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Rata-rata/struk: {formatRupiah(data.kpis.avgOrderValue)}
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">Laba Kotor (FEFO)</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700">
            {formatRupiah(data.kpis.grossProfit)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Margin kotor: {data.kpis.marginPercent}%
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">Total HPP Aktual</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {formatRupiah(data.kpis.totalCogs)}
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">Total Diskon &amp; Voucher</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-amber-700">
            {formatRupiah(data.kpis.totalDiscountAndVoucher)}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <section className="erp-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-heading">
                Tren Omzet Penjualan Harian
              </h2>
              <p className="text-[11px] text-slate-500">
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
          <div className="flex h-44 items-end gap-1.5 border-b border-slate-100 pt-4 pb-2">
            {data.dailyTrend.map((d) => {
              const rev = Number(d.revenue);
              const pct = rev > 0 ? Math.max(8, Math.round((rev / maxRev) * 100)) : 2;
              return (
                <div
                  key={d.date}
                  className="flex flex-1 flex-col items-center justify-end gap-1 h-full"
                  title={`${d.date}: ${formatRupiah(d.revenue)} (${d.transactions} trx)`}
                >
                  <div className="w-full max-w-[32px] flex-1 flex items-end rounded-md bg-slate-100/70 p-0.5">
                    <div
                      className={`w-full rounded-sm ${
                        rev > 0 ? "bg-primary" : "bg-slate-200"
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

        <section className="erp-card p-4 space-y-3">
          <h2 className="text-sm font-bold text-heading">
            Komposisi Metode Pembayaran
          </h2>
          {data.paymentBreakdown.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">
              Belum ada pembayaran pada periode ini.
            </p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {data.paymentBreakdown.map((pm) => (
                <div key={pm.channelId} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700">{pm.label}</span>
                    <span className="font-bold tabular-nums text-slate-900">
                      {formatRupiah(pm.amount)} ({pm.sharePercent}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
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
          <div className="border-b border-slate-100 bg-surface-subtle px-4 py-2.5">
            <h2 className="text-sm font-bold text-heading">
              Top 10 Produk Terlaris (Omzet)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-white text-left text-[11px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Produk</th>
                  <th className="px-3 py-2 text-right">Qty</th>
                  <th className="px-3 py-2 text-right">Omzet</th>
                  <th className="px-3 py-2 text-right">Laba Kotor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {data.topProducts.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-8 text-center text-slate-400">
                      Belum ada penjualan item pada periode ini.
                    </td>
                  </tr>
                ) : (
                  data.topProducts.map((p) => (
                    <tr key={p.productId}>
                      <td className="px-3 py-2 font-semibold text-slate-900">
                        {p.productName}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                        {formatIndonesianNumber(p.qtyBase, 0)} {p.unitLabel}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {formatRupiah(p.revenue)}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-emerald-700">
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
          <div className="border-b border-slate-100 bg-surface-subtle px-4 py-2.5">
            <h2 className="text-sm font-bold text-heading">
              Top 10 Pelanggan / Pasien
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-white text-left text-[11px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Pelanggan</th>
                  <th className="px-3 py-2 text-right">Transaksi</th>
                  <th className="px-3 py-2 text-right">Total Belanja</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {data.topCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-3 py-8 text-center text-slate-400">
                      Belum ada transaksi pada periode ini.
                    </td>
                  </tr>
                ) : (
                  data.topCustomers.map((c, i) => (
                    <tr key={`${c.customerId ?? "walkin"}-${i}`}>
                      <td className="px-3 py-2 font-semibold text-slate-900">
                        {c.customerName}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                        {c.transactions}x
                      </td>
                      <td className="px-3 py-2 text-right font-bold tabular-nums text-heading">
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
      <div>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Dashboard Penjualan
        </h1>
        <p className="text-xs text-slate-500">
          Pantau omzet harian, margin laba kotor FEFO, kanal pembayaran, dan peringkat produk serta pelanggan.
        </p>
      </div>
      <DashboardNav active="penjualan" />
      <Suspense fallback={<TableSkeleton rows={6} />}>
        <SalesDashboardLoader searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
