import { connection } from "next/server";
import { Suspense } from "react";
import { RackManager } from "@/components/master/rack-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { listRacks, listWarehouses } from "@/server/master/queries";

async function RackLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "MASTER_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="MASTER_MANAGE" />;
  }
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
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Master Rak Penyimpanan
        </h1>
        <p className="text-xs text-muted-foreground">
          Kelola lokasi rak obat per gudang untuk mempercepat pengambilan barang saat pelayanan resep &amp; stok opname.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <RackLoader />
      </Suspense>
    </div>
  );
}
