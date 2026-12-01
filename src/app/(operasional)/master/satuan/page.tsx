import { connection } from "next/server";
import { Suspense } from "react";
import { UnitManager } from "@/components/master/unit-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import { listUnitCatalogs } from "@/server/master/queries";

async function UnitLoader() {
  await connection();
  const ctx = await getApotekContext();
  const items = await listUnitCatalogs(ctx);
  return <UnitManager initialItems={items} />;
}

export default function MasterSatuanPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Master Satuan Kemasan
        </h1>
        <p className="text-xs text-slate-500">
          Katalog satuan baku (Strip, Box, Botol, Tablet, Tube, dll.) yang muncul sebagai rekomendasi saat input multi-satuan produk.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <UnitLoader />
      </Suspense>
    </div>
  );
}
