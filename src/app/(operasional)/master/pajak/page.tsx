import { connection } from "next/server";
import { Suspense } from "react";
import { TaxManager } from "@/components/master/tax-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import { listTaxes } from "@/server/master/queries";

async function TaxLoader() {
  await connection();
  const ctx = await getApotekContext();
  const items = await listTaxes(ctx);
  return <TaxManager initialItems={items} />;
}

export default function MasterPajakPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Master Pajak (PPN)
        </h1>
        <p className="text-xs text-slate-500">
          Kelola tarif pajak pembelian &amp; penjualan beserta mapping akun PPN Masukan dan PPN Keluaran.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <TaxLoader />
      </Suspense>
    </div>
  );
}
