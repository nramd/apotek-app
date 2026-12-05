import { Download } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import {
  getParetoAnalysis,
  type ParetoMetric,
} from "@/server/analytics/queries";

async function ParetoLoader({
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
      new Date(`${todayStr}T00:00:00.000+07:00`).getTime() - 29 * 86_400_000,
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
  const metric: ParetoMetric = sp.metric === "QTY" ? "QTY" : "REVENUE";

  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "ANALYTICS_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="ANALYTICS_MANAGE" />;
  }
  const data = await getParetoAnalysis(ctx, { from, to, metric });

  const toneForClass = (cls: "A" | "B" | "C") =>
    cls === "A" ? "emerald" : cls === "B" ? "amber" : "slate";

  const exportQs = `type=pareto&from=${from}&to=${to}&metric=${metric}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <form className="flex flex-wrap items-center gap-2 text-xs" method="get">
          <input
            type="date"
            name="from"
            defaultValue={from}
            className="h-8 rounded-lg border border-border bg-surface px-2 text-xs"
          />
          <span className="text-quiet">s/d</span>
          <input
            type="date"
            name="to"
            defaultValue={to}
            className="h-8 rounded-lg border border-border bg-surface px-2 text-xs"
          />
          <select
            name="metric"
            aria-label="Metrik pengurutan Pareto"
            defaultValue={metric}
            className="h-8 cursor-pointer rounded-lg border border-border-strong bg-surface pl-2.5 pr-8 text-xs text-foreground"
          >
            <option value="REVENUE">Berdasarkan Omzet (Rp)</option>
            <option value="QTY">Berdasarkan Qty Terjual</option>
          </select>
          <button
            type="submit"
            className="h-8 cursor-pointer rounded-lg bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            Hitung Pareto
          </button>
        </form>

        <div className="flex items-center gap-2">
          <a
            href={`/api/reports/export?${exportQs}&format=csv`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-foreground-secondary hover:bg-surface-subtle"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </a>
          <a
            href={`/api/reports/export?${exportQs}&format=xls`}
            className="inline-flex h-8.5 items-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export Excel (.xls)
          </a>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {data.classSummary.map((c) => (
          <div key={c.paretoClass} className="erp-card p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <Badge tone={toneForClass(c.paretoClass)}>
                Kelas {c.paretoClass} (
                {c.paretoClass === "A"
                  ? "0–80%"
                  : c.paretoClass === "B"
                    ? "80–95%"
                    : "95–100%"}
                )
              </Badge>
              <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                {c.skuCount} SKU
              </span>
            </div>
            <p className="text-lg font-bold tabular-nums text-heading">
              {metric === "REVENUE"
                ? formatRupiah(c.totalValue)
                : `${formatIndonesianNumber(c.totalValue, 0)} unit`}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Kontribusi total: <strong>{c.sharePercent}%</strong>
            </p>
          </div>
        ))}
      </div>

      <div className="erp-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border text-xs">
            <thead className="border-b border-border bg-surface text-left text-[12px] font-semibold text-foreground-secondary">
              <tr>
                <th className="px-3 py-2.5">Kelas</th>
                <th className="px-3 py-2.5">Produk</th>
                <th className="px-3 py-2.5 text-right">Qty Terjual</th>
                <th className="px-3 py-2.5 text-right">Omzet</th>
                <th className="px-3 py-2.5 text-right">Laba Kotor</th>
                <th className="px-3 py-2.5 text-right">Porsi</th>
                <th className="px-3 py-2.5 w-44">Kumulatif Pareto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface">
              {data.rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-quiet">
                    Belum ada produk aktif.
                  </td>
                </tr>
              ) : (
                data.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2">
                      <Badge tone={toneForClass(r.paretoClass)}>
                        Kelas {r.paretoClass}
                      </Badge>
                    </td>
                    <td className="px-3 py-2">
                      <Link
                        href={`/master/produk/${r.id}`}
                        className="font-semibold text-foreground hover:text-primary"
                      >
                        {r.productName}
                      </Link>
                      <div className="font-mono text-[11px] text-quiet">
                        {r.sku ?? "-"}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-foreground-secondary">
                      {formatIndonesianNumber(r.qtySoldBase, 0)} {r.unitLabel}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">
                      {formatRupiah(r.revenue)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-status-success">
                      {formatRupiah(r.grossProfit)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {r.sharePercent}%
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className={`h-full rounded-full ${
                              r.paretoClass === "A"
                                ? "bg-primary"
                                : r.paretoClass === "B"
                                  ? "bg-amber-500"
                                  : "bg-quiet"
                            }`}
                            style={{
                              width: `${Math.min(100, Number(r.cumulativePercent))}%`,
                            }}
                          />
                        </div>
                        <span className="w-12 text-right font-mono text-[11px] tabular-nums">
                          {r.cumulativePercent}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function ParetoPage(props: PageProps<"/analisis/pareto">) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Analisis Pareto A-B-C
        </h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Klasifikasi produk kontributor utama (Kelas A &le; 80%, Kelas B 80–95%, Kelas C &gt; 95%) untuk prioritas pengendalian stok.
        </p>
      </div>
      <Suspense fallback={<TableSkeleton rows={6} />}>
        <ParetoLoader searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
