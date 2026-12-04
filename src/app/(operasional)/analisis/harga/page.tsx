import { connection } from "next/server";
import { Suspense } from "react";
import { PricingClient } from "@/components/analytics/pricing-client";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { getPricingAnalysis } from "@/server/analytics/queries";

async function PricingLoader({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const sp = await searchParamsPromise;
  const rawMin = Number(sp.minMarginPercent || 15);
  const minMarginPercent = Number.isFinite(rawMin) ? rawMin : 15;

  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "ANALYTICS_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="ANALYTICS_MANAGE" />;
  }
  const data = await getPricingAnalysis(ctx, minMarginPercent);

  return (
    <div className="space-y-4">
      <form
        className="flex flex-wrap items-end gap-3 rounded-xl border border-border/90 bg-surface shadow-[0_1px_2px_rgba(24,25,29,0.04),0_6px_18px_-10px_rgba(24,25,29,0.06)] p-3.5 text-xs"
        method="get"
      >
        <div>
          <label
            htmlFor="minMarginPercent"
            className="mb-1 block font-semibold text-foreground-secondary"
          >
            Target Margin Minimal (%)
          </label>
          <input
            id="minMarginPercent"
            type="number"
            name="minMarginPercent"
            min={0}
            max={90}
            defaultValue={data.minMarginPercent}
            className="h-8 w-28 rounded-lg border border-border-strong bg-surface px-2 text-xs tabular-nums text-foreground"
          />
        </div>
        <button
          type="submit"
          className="h-8 cursor-pointer rounded-lg bg-primary px-3.5 text-xs font-semibold text-[#fdfcfa] transition-colors hover:bg-primary-hover"
        >
          Terapkan Batas Margin
        </button>
      </form>

      <PricingClient initialData={data} />
    </div>
  );
}

export default function AnalisisHargaPage(
  props: PageProps<"/analisis/harga">,
) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Analisis Harga Produk &amp; Margin
        </h1>
        <p className="text-xs text-muted-foreground">
          Deteksi produk dengan margin jual negatif atau tipis dibanding harga beli terakhir serta perbarui harga jual massal.
        </p>
      </div>
      <Suspense fallback={<TableSkeleton rows={6} />}>
        <PricingLoader searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
