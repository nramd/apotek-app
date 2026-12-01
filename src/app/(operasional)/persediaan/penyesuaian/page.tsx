import { connection } from "next/server";
import { Suspense } from "react";
import { AdjustmentManager } from "@/components/inventory/adjustment-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import {
  getActiveLotsForWarehouse,
  listStockAdjustments,
} from "@/server/inventory/queries";
import { listWarehouses } from "@/server/master/queries";

async function AdjustmentLoader() {
  await connection();
  const ctx = await getApotekContext();
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  const [items, warehouses, initialLots] = await Promise.all([
    listStockAdjustments(ctx),
    listWarehouses(ctx),
    getActiveLotsForWarehouse(ctx, ctx.warehouse.id),
  ]);

  return (
    <AdjustmentManager
      initialItems={items}
      warehouses={warehouses}
      defaultWarehouseId={ctx.warehouse.id}
      initialLots={initialLots}
      todayStr={todayStr}
    />
  );
}

export default function PenyesuaianStokPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Penyesuaian Stok Manual
        </h1>
        <p className="text-xs text-slate-500">
          Koreksi penambahan atau pengurangan stok batch akibat rusak, pecah, hilang, sampel, atau selisih hitung cepat.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <AdjustmentLoader />
      </Suspense>
    </div>
  );
}
