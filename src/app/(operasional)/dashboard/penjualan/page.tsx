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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#dfe3e0] bg-[#fafbfa] px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-medium text-[#4d5d55]">Periode:</span>
          {presets.map((p) => {
            const active = p.from === from && p.to === to;
            return (
              <Link
                key={p.id}
                href={`/dashboard/penjualan?from=${p.from}&to=${p.to}`}
                className={`inline-flex h-7 items-center rounded-md px-2.5 font-semibold transition-colors ${
                  active
                    ? "bg-[#177a52] text-[#fafbfa]"
                    : "border border-[#cfd6d2] bg-[#f7f8f7] text-[#3f4f47] hover:bg-[#eef1ef]"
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
            className="h-8 rounded-lg border border-[#cfd6d2] bg-[#fafbfa] px-2 text-xs tabular-nums text-[#15221c]"
          />
          <span className="text-[#5b6b63]">s/d</span>
          <input
            type="date"
            name="to"
            defaultValue={to}
            aria-label="Tanggal selesai"
            className="h-8 rounded-lg border border-[#cfd6d2] bg-[#fafbfa] px-2 text-xs tabular-nums text-[#15221c]"
          />
          <button
            type="submit"
            className="h-8 cursor-pointer rounded-lg bg-[#177a52] px-3 text-xs font-semibold text-[#fafbfa] transition-colors hover:bg-[#126140]"
          >
            Terapkan
          </button>
        </form>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl bg-[#15221c] p-4 text-[#fafbfa]">
          <p className="text-[11px] font-medium text-[#b9cbc1]">
            Total Omzet ({data.kpis.totalTransactions} struk)
          </p>
          <p className="mt-1 text-[22px] font-bold leading-tight tabular-nums text-emerald-300">
            {formatRupiah(data.kpis.totalRevenue)}
          </p>
          <p className="mt-1 text-[11px] tabular-nums text-[#b9cbc1]">
            Rata-rata/struk: {formatRupiah(data.kpis.avgOrderValue)}
          </p>
        </div>
        <div className="rounded-xl border border-[#dfe3e0] bg-[#fafbfa] p-4">
          <p className="text-[11px] font-medium text-[#4d5d55]">
            Laba Kotor (FEFO)
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-[#177a52]">
            {formatRupiah(data.kpis.grossProfit)}
          </p>
          <p className="mt-1 text-[11px] tabular-nums text-[#4d5d55]">
            Margin kotor: {data.kpis.marginPercent}%
          </p>
        </div>
        <div className="rounded-xl border border-[#dfe3e0] bg-[#fafbfa] p-4">
          <p className="text-[11px] font-medium text-[#4d5d55]">
            Total HPP Aktual
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-[#15221c]">
            {formatRupiah(data.kpis.totalCogs)}
          </p>
        </div>
        <div className="rounded-xl border border-[#dfe3e0] bg-[#fafbfa] p-4">
          <p className="text-[11px] font-medium text-[#4d5d55]">
            Total Diskon &amp; Voucher
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-amber-800">
            {formatRupiah(data.kpis.totalDiscountAndVoucher)}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <section className="space-y-3 rounded-xl border border-[#dfe3e0] bg-[#fafbfa] p-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#15221c]">
                Tren Omzet Penjualan Harian
              </h2>
              <p className="text-[11px] text-[#4d5d55]">
                Struk penjualan non-void per hari (WIB)
              </p>
            </div>
            <Link
              href={`/laporan?tab=penjualan&from=${from}&to=${to}`}
              className="text-xs font-semibold text-[#177a52] hover:underline"
            >
              Lihat Laporan &rarr;
            </Link>
          </div>
          <div className="flex h-44 items-end gap-1.5 border-b border-[#dfe3e0] pb-2 pt-4">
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
                  <div className="flex w-full max-w-[32px] flex-1 items-end rounded-md bg-[#eef1ef] p-0.5">
                    <div
                      className={`w-full rounded-xs ${
                        rev > 0 ? "bg-[#177a52]" : "bg-[#cfd6d2]"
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

        <section className="space-y-3 rounded-xl border border-[#dfe3e0] bg-[#fafbfa] p-4">
          <h2 className="text-sm font-bold text-[#15221c]">
            Komposisi Metode Pembayaran
          </h2>
          {data.paymentBreakdown.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#5b6b63]">
              Belum ada pembayaran pada periode ini.
            </p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {data.paymentBreakdown.map((pm) => (
                <div key={pm.channelId} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#3f4f47]">
                      {pm.label}
                    </span>
                    <span className="font-bold tabular-nums text-[#15221c]">
                      {formatRupiah(pm.amount)} ({pm.sharePercent}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#eef1ef]">
                    <div
                      className="h-full rounded-full bg-[#177a52]"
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
        <section className="overflow-hidden rounded-xl border border-[#dfe3e0] bg-[#fafbfa]">
          <div className="flex items-center justify-between border-b border-[#dfe3e0] bg-[#f3f5f3] px-4 py-2.5">
            <h2 className="text-sm font-bold text-[#15221c]">
              Top 10 Produk Terlaris (Omzet)
            </h2>
            <Link
              href="/analisis/pareto"
              className="text-xs font-semibold text-[#177a52] hover:underline"
            >
              Analisis Pareto &rarr;
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#dfe3e0] text-xs">
              <thead className="bg-[#f7f8f7] text-left text-[11px] font-bold uppercase text-[#4d5d55]">
                <tr>
                  <th className="px-3 py-2">Produk</th>
                  <th className="px-3 py-2 text-right">Qty</th>
                  <th className="px-3 py-2 text-right">Omzet</th>
                  <th className="px-3 py-2 text-right">Laba Kotor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dfe3e0]">
                {data.topProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-3 py-8 text-center text-[#5b6b63]"
                    >
                      Belum ada penjualan item pada periode ini.
                    </td>
                  </tr>
                ) : (
                  data.topProducts.map((p) => (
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
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-[#15221c]">
                        {formatRupiah(p.revenue)}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-[#177a52]">
                        {formatRupiah(p.grossProfit)}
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
              Top 10 Pelanggan / Pasien
            </h2>
            <Link
              href="/penjualan"
              className="text-xs font-semibold text-[#177a52] hover:underline"
            >
              Semua Transaksi &rarr;
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#dfe3e0] text-xs">
              <thead className="bg-[#f7f8f7] text-left text-[11px] font-bold uppercase text-[#4d5d55]">
                <tr>
                  <th className="px-3 py-2">Pelanggan</th>
                  <th className="px-3 py-2 text-right">Transaksi</th>
                  <th className="px-3 py-2 text-right">Total Belanja</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dfe3e0]">
                {data.topCustomers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-3 py-8 text-center text-[#5b6b63]"
                    >
                      Belum ada transaksi pada periode ini.
                    </td>
                  </tr>
                ) : (
                  data.topCustomers.map((c, i) => (
                    <tr
                      key={`${c.customerId ?? "walkin"}-${i}`}
                      className="hover:bg-[#f7f8f7]"
                    >
                      <td className="px-3 py-2 font-semibold text-[#15221c]">
                        {c.customerName}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-[#4d5d55]">
                        {c.transactions}x
                      </td>
                      <td className="px-3 py-2 text-right font-bold tabular-nums text-[#15221c]">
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-[#15221c]">
            Dashboard Penjualan
          </h1>
          <p className="text-xs text-[#4d5d55]">
            Pantau omzet harian, margin laba kotor FEFO, kanal pembayaran, serta peringkat produk &amp; pasien.
          </p>
        </div>

        <Link
          href="/kasir"
          className="inline-flex h-9 items-center rounded-lg bg-[#177a52] px-3.5 text-xs font-semibold text-[#fafbfa] transition-colors hover:bg-[#126140]"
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
