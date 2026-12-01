import { connection } from "next/server";
import { Suspense } from "react";
import { DefectaClient } from "@/components/analytics/defecta-client";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { getDefectaAnalysis } from "@/server/analytics/queries";

async function DefectaLoader({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const sp = await searchParamsPromise;
  const periodDays = Number(sp.periodDays || 30);
  const leadTimeDays = Number(sp.leadTimeDays || 7);
  const targetCoverageDays = Number(sp.targetCoverageDays || 14);
  const onlyNeeded = sp.onlyNeeded === "true";

  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "ANALYTICS_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="ANALYTICS_MANAGE" />;
  }
  const data = await getDefectaAnalysis(ctx, {
    periodDays: Number.isFinite(periodDays) ? periodDays : 30,
    leadTimeDays: Number.isFinite(leadTimeDays) ? leadTimeDays : 7,
    targetCoverageDays: Number.isFinite(targetCoverageDays)
      ? targetCoverageDays
      : 14,
    onlyNeeded,
  });

  return (
    <div className="space-y-4">
      <form
        className="erp-card flex flex-wrap items-end gap-3 p-3.5 text-xs"
        method="get"
      >
        <div>
          <label className="mb-1 block font-semibold text-slate-700">
            Periode Histori Jual (Hari)
          </label>
          <input
            type="number"
            name="periodDays"
            min={7}
            max={180}
            defaultValue={data.periodDays}
            className="h-8 w-28 rounded-lg border border-slate-200 bg-white px-2 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block font-semibold text-slate-700">
            Lead Time PBF (Hari)
          </label>
          <input
            type="number"
            name="leadTimeDays"
            min={0}
            max={60}
            defaultValue={data.leadTimeDays}
            className="h-8 w-24 rounded-lg border border-slate-200 bg-white px-2 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block font-semibold text-slate-700">
            Target Cakupan Stok (Hari)
          </label>
          <input
            type="number"
            name="targetCoverageDays"
            min={1}
            max={90}
            defaultValue={data.targetCoverageDays}
            className="h-8 w-28 rounded-lg border border-slate-200 bg-white px-2 text-xs"
          />
        </div>
        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 font-medium text-slate-700">
          <input
            type="checkbox"
            name="onlyNeeded"
            value="true"
            defaultChecked={onlyNeeded}
            className="h-4 w-4 rounded border-slate-300 text-primary"
          />
          Hanya yang perlu order
        </label>
        <button
          type="submit"
          className="h-8 cursor-pointer rounded-lg bg-chrome px-3 text-xs font-semibold text-white hover:bg-chrome-deep"
        >
          Hitung Ulang Saran
        </button>
      </form>

      <DefectaClient initialData={data} />
    </div>
  );
}

export default function DefectaPage(props: PageProps<"/analisis/defecta">) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Analisis Pembelian (Defecta) &amp; Auto-PO
        </h1>
        <p className="text-xs text-slate-500">
          Hitung Days of Supply dan Reorder Point dari riwayat penjualan FEFO, lalu terbitkan Surat Pesanan (PO) ke PBF dalam satu klik.
        </p>
      </div>
      <Suspense fallback={<TableSkeleton rows={6} />}>
        <DefectaLoader searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
