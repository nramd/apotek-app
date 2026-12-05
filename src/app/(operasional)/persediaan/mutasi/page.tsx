import { connection } from "next/server";
import { Suspense } from "react";
import { TransferManager } from "@/components/inventory/transfer-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import {
  getActiveLotsForWarehouse,
  listStockTransfers,
} from "@/server/inventory/queries";
import { listWarehouses } from "@/server/master/queries";

async function TransferLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "INVENTORY_MUTATE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="INVENTORY_MUTATE" />;
  }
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
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Perpindahan / Mutasi Stok Antar Gudang
        </h1>
        <p className="text-xs text-muted-foreground">
          Pindahkan batch stok antar gudang secara atomik dengan mempertahankan nomor batch, tanggal ED, dan HPP asli.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <TransferLoader />
      </Suspense>
    </div>
  );
}
