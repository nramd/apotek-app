import { connection } from "next/server";
import { Suspense } from "react";
import { RackManager } from "@/components/master/rack-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import { listRacks, listWarehouses } from "@/server/master/queries";

async function RackLoader() {
  await connection();
  const ctx = await getApotekContext();
  const [items, warehouses] = await Promise.all([
    listRacks(ctx),
    listWarehouses(ctx),
  ]);
  return <RackManager initialItems={items} warehouses={warehouses} />;
}

export default function MasterRakPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Master Rak Penyimpanan
        </h1>
        <p className="text-xs text-slate-500">
          Kelola lokasi rak obat per gudang untuk mempercepat pengambilan barang saat pelayanan resep &amp; stok opname.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <RackLoader />
      </Suspense>
    </div>
  );
}
