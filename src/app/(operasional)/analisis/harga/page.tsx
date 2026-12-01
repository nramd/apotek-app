import { connection } from "next/server";
import { Suspense } from "react";
import { PricingClient } from "@/components/analytics/pricing-client";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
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

  const ctx = await getApotekContext();
  const data = await getPricingAnalysis(ctx, minMarginPercent);

  return (
    <div className="space-y-4">
      <form
        className="erp-card flex flex-wrap items-end gap-3 p-3.5 text-xs"
        method="get"
      >
        <div>
          <label className="mb-1 block font-semibold text-slate-700">
            Target Margin Minimal (%)
          </label>
          <input
            type="number"
            name="minMarginPercent"
            min={0}
            max={90}
            defaultValue={data.minMarginPercent}
            className="h-8 w-28 rounded-lg border border-slate-200 bg-white px-2 text-xs"
          />
        </div>
        <button
          type="submit"
          className="h-8 cursor-pointer rounded-lg bg-chrome px-3 text-xs font-semibold text-white hover:bg-chrome-deep"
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
        <p className="text-xs text-slate-500">
          Deteksi produk dengan margin jual negatif atau tipis dibanding harga beli terakhir serta perbarui harga jual massal.
        </p>
      </div>
      <Suspense fallback={<TableSkeleton rows={6} />}>
        <PricingLoader searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
