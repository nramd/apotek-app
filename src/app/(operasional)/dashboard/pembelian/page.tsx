import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { Badge } from "@/components/ui/badge";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { formatRupiah } from "@/lib/currency";
import { getPurchasingDashboard } from "@/server/dashboards/queries";

async function PurchasingDashboardLoader({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const sp = await searchParamsPromise;
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const monthStart = `${todayStr.slice(0, 7)}-01`;

  const from =
    typeof sp.from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.from)
      ? sp.from
      : monthStart;
  const to =
    typeof sp.to === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.to)
      ? sp.to
      : todayStr;

  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "PURCHASING_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="PURCHASING_MANAGE" />;
  }
  const data = await getPurchasingDashboard(ctx, from, to);

  return (
    <div className="space-y-5">
      <form className="flex flex-wrap items-center justify-between gap-2 text-xs" method="get">
        <p className="text-slate-600">
          Periode belanja PBF: <strong className="text-slate-900">{from}</strong> s/d{" "}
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
            Total Pembelian ({data.kpis.invoiceCount} faktur)
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-heading">
            {formatRupiah(data.kpis.totalPurchasing)}
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">Sisa Utang Usaha (PBF)</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-amber-700">
            {formatRupiah(data.kpis.totalOutstandingPayable)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {data.kpis.dueWithin7DaysCount} faktur jatuh tempo &le; 7 hari
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">Utang Lewat Jatuh Tempo</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-rose-700">
            {formatRupiah(data.kpis.totalOverduePayable)}
          </p>
        </div>
        <div className="erp-card p-4">
          <p className="text-xs text-slate-500">Surat Pesanan (PO) Aktif</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {data.kpis.activePoCount} PO
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="erp-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 bg-surface-subtle px-4 py-2.5">
            <h2 className="text-sm font-bold text-heading">
              Utang Pembelian Jatuh Tempo Terdekat
            </h2>
            <Link
              href="/keuangan/utang"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Kelola Utang &rarr;
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-white text-left text-[11px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Faktur &amp; PBF</th>
                  <th className="px-3 py-2">Jatuh Tempo</th>
                  <th className="px-3 py-2 text-right">Sisa Utang</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {data.duePayables.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-3 py-8 text-center text-slate-400">
                      Tidak ada utang pembelian yang belum lunas.
                    </td>
                  </tr>
                ) : (
                  data.duePayables.map((d) => (
                    <tr key={d.id}>
                      <td className="px-3 py-2">
                        <div className="font-mono font-semibold text-slate-900">
                          {d.invoiceCode}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {d.supplierName}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <Badge
                          tone={
                            d.daysUntilDue < 0
                              ? "rose"
                              : d.daysUntilDue <= 7
                                ? "amber"
                                : "slate"
                          }
                        >
                          {d.dueDate} ({d.daysUntilDue}h)
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-right font-bold tabular-nums text-rose-700">
                        {formatRupiah(d.remainingAmount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="erp-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 bg-surface-subtle px-4 py-2.5">
            <h2 className="text-sm font-bold text-heading">
              Surat Pesanan (PO) Aktif
            </h2>
            <Link
              href="/pembelian/pesanan"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Kelola PO &rarr;
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-white text-left text-[11px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Kode &amp; PBF</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2 text-right">Estimasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {data.activeOrders.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-3 py-8 text-center text-slate-400">
                      Belum ada PO aktif.
                    </td>
                  </tr>
                ) : (
                  data.activeOrders.map((po) => (
                    <tr key={po.id}>
                      <td className="px-3 py-2">
                        <div className="font-mono font-semibold text-slate-900">
                          {po.poCode} ({po.poType})
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {po.supplierName} · {po.orderDate}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <Badge tone="sky">{po.status}</Badge>
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {formatRupiah(po.estimatedTotal)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="erp-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 bg-surface-subtle px-4 py-2.5">
          <h2 className="text-sm font-bold text-heading">
            Top Supplier / PBF Berdasarkan Nilai Pembelian
          </h2>
          <Link
            href={`/laporan?tab=pembelian&from=${from}&to=${to}`}
            className="text-xs font-semibold text-primary hover:underline"
          >
            Lihat Laporan Pembelian &rarr;
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-white text-left text-[11px] font-bold uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2">Supplier / PBF</th>
                <th className="px-3 py-2 text-right">Faktur</th>
                <th className="px-3 py-2 text-right">Total Belanja</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {data.topSuppliers.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-3 py-8 text-center text-slate-400">
                    Belum ada pembelian pada periode ini.
                  </td>
                </tr>
              ) : (
                data.topSuppliers.map((s) => (
                  <tr key={s.supplierId}>
                    <td className="px-3 py-2 font-semibold text-slate-900">
                      {s.supplierName}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                      {s.invoiceCount} faktur
                    </td>
                    <td className="px-3 py-2 text-right font-bold tabular-nums text-heading">
                      {formatRupiah(s.totalSpend)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default function DashboardPembelianPage(
  props: PageProps<"/dashboard/pembelian">,
) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Dashboard Pembelian &amp; Utang PBF
        </h1>
        <p className="text-xs text-slate-500">
          Pantau realisasi pembelian, utang kredit jatuh tempo, Surat Pesanan aktif, dan performa PBF.
        </p>
      </div>
      <DashboardNav active="pembelian" />
      <Suspense fallback={<TableSkeleton rows={6} />}>
        <PurchasingDashboardLoader searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
