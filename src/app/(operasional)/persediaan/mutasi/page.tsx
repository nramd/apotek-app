import { connection } from "next/server";
import { Suspense } from "react";
import { TransferManager } from "@/components/inventory/transfer-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import {
  getActiveLotsForWarehouse,
  listStockTransfers,
} from "@/server/inventory/queries";
import { listWarehouses } from "@/server/master/queries";

async function TransferLoader() {
  await connection();
  const ctx = await getApotekContext();
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  const [items, warehouses, initialLots] = await Promise.all([
    listStockTransfers(ctx),
    listWarehouses(ctx),
    getActiveLotsForWarehouse(ctx, ctx.warehouse.id),
  ]);

  return (
    <TransferManager
      initialItems={items}
      warehouses={warehouses}
      defaultFromId={ctx.warehouse.id}
      initialLots={initialLots}
      todayStr={todayStr}
    />
  );
}

export default function MutasiAntarGudangPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Perpindahan / Mutasi Stok Antar Gudang
        </h1>
        <p className="text-xs text-slate-500">
          Pindahkan batch stok antar gudang secara atomik dengan mempertahankan nomor batch, tanggal ED, dan HPP asli.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <TransferLoader />
      </Suspense>
    </div>
  );
}
