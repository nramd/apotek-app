import { connection } from "next/server";
import { Suspense } from "react";
import { WarehouseManager } from "@/components/master/warehouse-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import { listWarehouses } from "@/server/master/queries";

async function WarehouseLoader() {
  await connection();
  const ctx = await getApotekContext();
  const items = await listWarehouses(ctx);
  return <WarehouseManager initialItems={items} />;
}

export default function MasterGudangPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Master Gudang
        </h1>
        <p className="text-xs text-slate-500">
          Kelola daftar gudang penyimpanan dan tentukan gudang default aktif untuk penerimaan faktur &amp; kasir POS.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <WarehouseLoader />
      </Suspense>
    </div>
  );
}
