import { connection } from "next/server";
import { Suspense } from "react";
import { OpnameListManager } from "@/components/inventory/opname-list-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { listStockOpnames } from "@/server/inventory/queries";
import { listRacks, listWarehouses } from "@/server/master/queries";

async function OpnameListLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "INVENTORY_MUTATE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="INVENTORY_MUTATE" />;
  }
  const [items, warehouses, racks] = await Promise.all([
    listStockOpnames(ctx),
    listWarehouses(ctx),
    listRacks(ctx),
  ]);
  return (
    <OpnameListManager
      initialItems={items}
      warehouses={warehouses}
      racks={racks}
    />
  );
}

export default function StokOpnamePage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Stok Opname
        </h1>
        <p className="text-xs text-muted-foreground">
          Lakukan perhitungan fisik stok per gudang atau rak, tinjau selisih kuantitas &amp; nilai HPP, lalu finalisasi secara atomik.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <OpnameListLoader />
      </Suspense>
    </div>
  );
}
