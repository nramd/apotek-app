import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ExpiredStockManager } from "@/components/inventory/expired-stock-manager";
import { AccessDenied } from "@/components/layout/access-denied";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import {
  listExpiredDisposals,
  listExpiringLots,
} from "@/server/inventory/queries";
import { listWarehouses } from "@/server/master/queries";

async function ExpiredStockLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "INVENTORY_MUTATE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="INVENTORY_MUTATE" />;
  }
  const [lots, disposals, warehouses] = await Promise.all([
    listExpiringLots(ctx),
    listExpiredDisposals(ctx),
    listWarehouses(ctx),
  ]);
  return (
    <ExpiredStockManager
      initialLots={lots}
      initialDisposals={disposals}
      warehouses={warehouses}
    />
  );
}

export default function StokKadaluarsaPage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
            Stok Kedaluwarsa &amp; Pemusnahan Batch
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Pantau batch mendekati atau melewati tanggal ED, audit kartu stok per batch, serta catat berita acara pemusnahan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/master/produk"
            className="inline-flex h-9 items-center rounded-lg border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
          >
            Master Obat
          </Link>
          <Link
            href="/laporan?tab=stok-ed"
            className="inline-flex h-9 items-center rounded-lg border border-border-strong bg-surface px-3.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
          >
            Ringkasan ED
          </Link>
        </div>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <ExpiredStockLoader />
      </Suspense>
    </div>
  );
}
