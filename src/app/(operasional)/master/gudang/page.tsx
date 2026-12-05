import { connection } from "next/server";
import { Suspense } from "react";
import { WarehouseManager } from "@/components/master/warehouse-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { listWarehouses } from "@/server/master/queries";

async function WarehouseLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "MASTER_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="MASTER_MANAGE" />;
  }
  const items = await listWarehouses(ctx);
  return <WarehouseManager initialItems={items} />;
}

export default function MasterGudangPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Master Gudang
        </h1>
        <p className="text-xs text-muted-foreground">
          Kelola daftar gudang penyimpanan dan tentukan gudang default aktif untuk penerimaan faktur &amp; kasir POS.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <WarehouseLoader />
      </Suspense>
    </div>
  );
}
