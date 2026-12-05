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
    <div className="space-y-5">
      <div className="erp-card flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-medium text-muted-foreground">Periode:</span>
          {presets.map((p) => {
            const active = p.from === from && p.to === to;
            return (
              <Link
                key={p.id}
                href={`/dashboard/pembelian?from=${p.from}&to=${p.to}`}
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
            Total Pembelian ({data.kpis.invoiceCount} faktur)
          </p>
          <p className="mt-1.5 text-2xl font-bold leading-tight tabular-nums text-white">
            {formatRupiah(data.kpis.totalPurchasing)}
          </p>
        </div>

        <div className="erp-card border-amber-200 bg-status-warning-soft/55 p-5">
          <p className="text-[11px] font-medium text-amber-900">
            Sisa Utang Usaha (PBF)
          </p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-status-warning">
            {formatRupiah(data.kpis.totalOutstandingPayable)}
          </p>
          <p className="mt-2 text-[11px] tabular-nums text-amber-900">
            {data.kpis.dueWithin7DaysCount} faktur jatuh tempo &le; 7 hari
          </p>
        </div>

        <div className="erp-card border-rose-200 bg-status-danger-soft/55 p-5">
          <p className="text-[11px] font-medium text-rose-900">
            Utang Lewat Jatuh Tempo
          </p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-status-danger">
            {formatRupiah(data.kpis.totalOverduePayable)}
          </p>
        </div>

        <div className="erp-card flex flex-col justify-between p-5">
          <div>
            <p className="text-[11px] font-medium text-muted-foreground">
              Surat Pesanan (PO) Aktif
            </p>
            <p className="mt-1.5 text-xl font-bold tabular-nums text-heading">
              {data.kpis.activePoCount} PO
            </p>
          </div>
          <Link
            href="/pembelian/pesanan"
            className="mt-2 inline-flex text-[11px] font-semibold text-primary hover:underline"
          >
            Buka Surat Pesanan &rarr;
          </Link>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="erp-card overflow-hidden">
          <div className="provenance-band flex items-center justify-between px-4 py-3">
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
            <table className="min-w-full divide-y divide-border text-xs">
              <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase text-muted-foreground">
                <tr>
                  <th className="px-3.5 py-2.5">Faktur &amp; PBF</th>
                  <th className="px-3.5 py-2.5">Jatuh Tempo</th>
                  <th className="px-3.5 py-2.5 text-right">Sisa Utang</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.duePayables.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-3.5 py-8 text-center text-quiet"
                    >
                      Tidak ada utang pembelian yang belum lunas.
                    </td>
                  </tr>
                ) : (
                  data.duePayables.map((d) => (
                    <tr key={d.id} className="hover:bg-surface-subtle">
                      <td className="px-3.5 py-2.5">
                        <div className="font-mono font-semibold text-foreground">
                          {d.invoiceCode}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {d.supplierName}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 tabular-nums">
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
                      <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-status-danger">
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
          <div className="provenance-band flex items-center justify-between px-4 py-3">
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
            <table className="min-w-full divide-y divide-border text-xs">
              <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase text-muted-foreground">
                <tr>
                  <th className="px-3.5 py-2.5">Kode &amp; PBF</th>
                  <th className="px-3.5 py-2.5">Status</th>
                  <th className="px-3.5 py-2.5 text-right">Estimasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.activeOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-3.5 py-8 text-center text-quiet"
                    >
                      Belum ada PO aktif.
                    </td>
                  </tr>
                ) : (
                  data.activeOrders.map((po) => (
                    <tr key={po.id} className="hover:bg-surface-subtle">
                      <td className="px-3.5 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            href={`/pembelian/baru?poId=${po.id}`}
                            className="font-mono font-semibold text-foreground hover:text-primary"
                          >
                            {po.poCode}
                          </Link>
                          <Badge tone={getPurchaseOrderTypeTone(po.poType)}>
                            {po.poType}
                          </Badge>
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {po.supplierName} · {po.orderDate}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <Badge tone="sky">{po.status}</Badge>
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums text-foreground">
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
        <div className="provenance-band flex items-center justify-between px-4 py-3">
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
          <table className="min-w-full divide-y divide-border text-xs">
            <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase text-muted-foreground">
              <tr>
                <th className="px-3.5 py-2.5">Supplier / PBF</th>
                <th className="px-3.5 py-2.5 text-right">Faktur</th>
                <th className="px-3.5 py-2.5 text-right">Total Belanja</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.topSuppliers.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className="px-3.5 py-8 text-center text-quiet"
                  >
                    Belum ada pembelian pada periode ini.
                  </td>
                </tr>
              ) : (
                data.topSuppliers.map((s) => (
                  <tr key={s.supplierId} className="hover:bg-surface-subtle">
                    <td className="px-3.5 py-2.5 font-semibold text-foreground">
                      {s.supplierName}
                    </td>
                    <td className="px-3.5 py-2.5 text-right tabular-nums text-muted-foreground">
                      {s.invoiceCount} faktur
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-foreground">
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
            Dashboard Pembelian &amp; Utang PBF
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Pantau realisasi pembelian, utang kredit jatuh tempo, Surat Pesanan aktif, dan performa PBF.
          </p>
        </div>

        <Link
          href="/pembelian/baru"
          className="inline-flex h-9.5 items-center rounded-[10px] bg-primary px-4 text-[13px] font-semibold text-primary-foreground shadow-[0_1px_2px_rgba(103,61,230,0.2)] transition-colors hover:bg-primary-hover"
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
