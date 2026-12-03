import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { AccessDenied } from "@/components/layout/access-denied";
import { Badge } from "@/components/ui/badge";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { formatRupiah } from "@/lib/currency";
import {
  getPurchaseOrderTypeTone,
  getReportPeriodPresets,
} from "@/lib/pharmacy-semantics";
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
    return (
      <AccessDenied
        role={ctx.user.role}
        requiredPermission="PURCHASING_MANAGE"
      />
    );
  }
  const data = await getPurchasingDashboard(ctx, from, to);
  const presets = getReportPeriodPresets(todayStr);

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
                href={`/dashboard/pembelian?from=${p.from}&to=${p.to}`}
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
            Total Pembelian ({data.kpis.invoiceCount} faktur)
          </p>
          <p className="mt-1 text-[22px] font-bold leading-tight tabular-nums text-emerald-300">
            {formatRupiah(data.kpis.totalPurchasing)}
          </p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <p className="text-[11px] font-medium text-amber-900">
            Sisa Utang Usaha (PBF)
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-amber-800">
            {formatRupiah(data.kpis.totalOutstandingPayable)}
          </p>
          <p className="mt-1 text-[11px] tabular-nums text-amber-900">
            {data.kpis.dueWithin7DaysCount} faktur jatuh tempo &le; 7 hari
          </p>
        </div>

        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
          <p className="text-[11px] font-medium text-rose-900">
            Utang Lewat Jatuh Tempo
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-rose-700">
            {formatRupiah(data.kpis.totalOverduePayable)}
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-[#dfe3e0] bg-[#fafbfa] p-4">
          <div>
            <p className="text-[11px] font-medium text-[#4d5d55]">
              Surat Pesanan (PO) Aktif
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[#15221c]">
              {data.kpis.activePoCount} PO
            </p>
          </div>
          <Link
            href="/pembelian/pesanan"
            className="mt-2 inline-flex text-[11px] font-semibold text-[#177a52] hover:underline"
          >
            Buka Surat Pesanan &rarr;
          </Link>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="overflow-hidden rounded-xl border border-[#dfe3e0] bg-[#fafbfa]">
          <div className="flex items-center justify-between border-b border-[#dfe3e0] bg-[#f3f5f3] px-4 py-2.5">
            <h2 className="text-sm font-bold text-[#15221c]">
              Utang Pembelian Jatuh Tempo Terdekat
            </h2>
            <Link
              href="/keuangan/utang"
              className="text-xs font-semibold text-[#177a52] hover:underline"
            >
              Kelola Utang &rarr;
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#dfe3e0] text-xs">
              <thead className="bg-[#f7f8f7] text-left text-[11px] font-bold uppercase text-[#4d5d55]">
                <tr>
                  <th className="px-3 py-2">Faktur &amp; PBF</th>
                  <th className="px-3 py-2">Jatuh Tempo</th>
                  <th className="px-3 py-2 text-right">Sisa Utang</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dfe3e0]">
                {data.duePayables.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-3 py-8 text-center text-[#5b6b63]"
                    >
                      Tidak ada utang pembelian yang belum lunas.
                    </td>
                  </tr>
                ) : (
                  data.duePayables.map((d) => (
                    <tr key={d.id} className="hover:bg-[#f7f8f7]">
                      <td className="px-3 py-2">
                        <div className="font-mono font-semibold text-[#15221c]">
                          {d.invoiceCode}
                        </div>
                        <div className="text-[11px] text-[#4d5d55]">
                          {d.supplierName}
                        </div>
                      </td>
                      <td className="px-3 py-2 tabular-nums">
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

        <section className="overflow-hidden rounded-xl border border-[#dfe3e0] bg-[#fafbfa]">
          <div className="flex items-center justify-between border-b border-[#dfe3e0] bg-[#f3f5f3] px-4 py-2.5">
            <h2 className="text-sm font-bold text-[#15221c]">
              Surat Pesanan (PO) Aktif
            </h2>
            <Link
              href="/pembelian/pesanan"
              className="text-xs font-semibold text-[#177a52] hover:underline"
            >
              Kelola PO &rarr;
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#dfe3e0] text-xs">
              <thead className="bg-[#f7f8f7] text-left text-[11px] font-bold uppercase text-[#4d5d55]">
                <tr>
                  <th className="px-3 py-2">Kode &amp; PBF</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2 text-right">Estimasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dfe3e0]">
                {data.activeOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-3 py-8 text-center text-[#5b6b63]"
                    >
                      Belum ada PO aktif.
                    </td>
                  </tr>
                ) : (
                  data.activeOrders.map((po) => (
                    <tr key={po.id} className="hover:bg-[#f7f8f7]">
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            href={`/pembelian/baru?poId=${po.id}`}
                            className="font-mono font-semibold text-[#15221c] hover:text-[#177a52]"
                          >
                            {po.poCode}
                          </Link>
                          <Badge tone={getPurchaseOrderTypeTone(po.poType)}>
                            {po.poType}
                          </Badge>
                        </div>
                        <div className="text-[11px] text-[#4d5d55]">
                          {po.supplierName} · {po.orderDate}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <Badge tone="sky">{po.status}</Badge>
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-[#15221c]">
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

      <section className="overflow-hidden rounded-xl border border-[#dfe3e0] bg-[#fafbfa]">
        <div className="flex items-center justify-between border-b border-[#dfe3e0] bg-[#f3f5f3] px-4 py-2.5">
          <h2 className="text-sm font-bold text-[#15221c]">
            Top Supplier / PBF Berdasarkan Nilai Pembelian
          </h2>
          <Link
            href={`/laporan?tab=pembelian&from=${from}&to=${to}`}
            className="text-xs font-semibold text-[#177a52] hover:underline"
          >
            Lihat Laporan Pembelian &rarr;
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#dfe3e0] text-xs">
            <thead className="bg-[#f7f8f7] text-left text-[11px] font-bold uppercase text-[#4d5d55]">
              <tr>
                <th className="px-3 py-2">Supplier / PBF</th>
                <th className="px-3 py-2 text-right">Faktur</th>
                <th className="px-3 py-2 text-right">Total Belanja</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dfe3e0]">
              {data.topSuppliers.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className="px-3 py-8 text-center text-[#5b6b63]"
                  >
                    Belum ada pembelian pada periode ini.
                  </td>
                </tr>
              ) : (
                data.topSuppliers.map((s) => (
                  <tr key={s.supplierId} className="hover:bg-[#f7f8f7]">
                    <td className="px-3 py-2 font-semibold text-[#15221c]">
                      {s.supplierName}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-[#4d5d55]">
                      {s.invoiceCount} faktur
                    </td>
                    <td className="px-3 py-2 text-right font-bold tabular-nums text-[#15221c]">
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-[#15221c]">
            Dashboard Pembelian &amp; Utang PBF
          </h1>
          <p className="text-xs text-[#4d5d55]">
            Pantau realisasi pembelian, utang kredit jatuh tempo, Surat Pesanan aktif, dan performa PBF.
          </p>
        </div>

        <Link
          href="/pembelian/baru"
          className="inline-flex h-9 items-center rounded-lg bg-[#177a52] px-3.5 text-xs font-semibold text-[#fafbfa] transition-colors hover:bg-[#126140]"
        >
          + Terima Faktur PBF
        </Link>
      </div>
      <DashboardNav active="pembelian" />
      <Suspense fallback={<TableSkeleton rows={6} />}>
        <PurchasingDashboardLoader searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
