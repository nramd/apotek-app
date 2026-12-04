import { connection } from "next/server";
import { Suspense } from "react";
import { DefectaClient } from "@/components/analytics/defecta-client";
import { AccessDenied } from "@/components/layout/access-denied";
import { ProcurementStepsBar } from "@/components/purchasing/procurement-steps-bar";
import { TableSkeleton } from "@/components/ui/table-shell";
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
    return (
      <AccessDenied
        role={ctx.user.role}
        requiredPermission="ANALYTICS_MANAGE"
      />
    );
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
      <ProcurementStepsBar active="defecta" />

      <form
        className="flex flex-wrap items-end gap-3 rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] p-3.5 text-xs"
        method="get"
      >
        <div>
          <label
            htmlFor="periodDays"
            className="mb-1 block font-semibold text-foreground-secondary"
          >
            Histori Jual (Hari)
          </label>
          <input
            id="periodDays"
            type="number"
            name="periodDays"
            min={7}
            max={180}
            defaultValue={data.periodDays}
            className="h-8 w-24 rounded-lg border border-border-strong bg-surface px-2 text-xs tabular-nums text-foreground focus:border-primary focus:outline-none"
          />
        </div>
        <div>
          <label
            htmlFor="leadTimeDays"
            className="mb-1 block font-semibold text-foreground-secondary"
          >
            Lead Time PBF (Hari)
          </label>
          <input
            id="leadTimeDays"
            type="number"
            name="leadTimeDays"
            min={0}
            max={60}
            defaultValue={data.leadTimeDays}
            className="h-8 w-24 rounded-lg border border-border-strong bg-surface px-2 text-xs tabular-nums text-foreground focus:border-primary focus:outline-none"
          />
        </div>
        <div>
          <label
            htmlFor="targetCoverageDays"
            className="mb-1 block font-semibold text-foreground-secondary"
          >
            Target Stok (Hari)
          </label>
          <input
            id="targetCoverageDays"
            type="number"
            name="targetCoverageDays"
            min={1}
            max={90}
            defaultValue={data.targetCoverageDays}
            className="h-8 w-24 rounded-lg border border-border-strong bg-surface px-2 text-xs tabular-nums text-foreground focus:border-primary focus:outline-none"
          />
        </div>
        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 font-medium text-foreground-secondary">
          <input
            type="checkbox"
            name="onlyNeeded"
            value="true"
            defaultChecked={onlyNeeded}
            className="h-4 w-4 rounded border-border-strong text-primary"
          />
          Hanya yang perlu order
        </label>
        <button
          type="submit"
          className="h-8 cursor-pointer rounded-lg bg-primary px-3.5 text-xs font-semibold text-[#fdfcfa] transition-colors hover:bg-primary-hover"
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
        <h1 className="text-lg font-bold tracking-tight text-foreground">
          Analisis Pembelian (Defecta) &amp; Auto-PO
        </h1>
        <p className="text-xs text-muted-foreground">
          Kelompokkan kebutuhan order berdasarkan histori penjualan &amp; PBF terakhir, lalu terbitkan Surat Pesanan (PO/SP) langsung.
        </p>
      </div>
      <Suspense fallback={<TableSkeleton rows={6} />}>
        <DefectaLoader searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
