import { connection } from "next/server";
import { Suspense } from "react";
import { AdjustmentManager } from "@/components/inventory/adjustment-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import {
  getActiveLotsForWarehouse,
  listStockAdjustments,
} from "@/server/inventory/queries";
import { listWarehouses } from "@/server/master/queries";

async function AdjustmentLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "INVENTORY_MUTATE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="INVENTORY_MUTATE" />;
  }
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
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Penyesuaian Stok Manual
        </h1>
        <p className="text-xs text-muted-foreground">
          Koreksi penambahan atau pengurangan stok batch akibat rusak, pecah, hilang, sampel, atau selisih hitung cepat.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <AdjustmentLoader />
      </Suspense>
    </div>
  );
}
