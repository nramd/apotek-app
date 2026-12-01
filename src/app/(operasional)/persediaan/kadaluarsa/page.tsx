import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ExpiredStockManager } from "@/components/inventory/expired-stock-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import {
  listExpiredDisposals,
  listExpiringLots,
} from "@/server/inventory/queries";
import { listWarehouses } from "@/server/master/queries";

async function ExpiredStockLoader() {
  await connection();
  const ctx = await getApotekContext();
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
          <h1 className="text-xl font-bold tracking-tight text-heading">
            Stok Kedaluwarsa &amp; Pemusnahan Batch
          </h1>
          <p className="text-xs text-slate-500">
            Pantau batch mendekati atau melewati tanggal kedaluwarsa serta catat pemusnahan obat dengan berita acara dan jurnal kerugian.
          </p>
        </div>

        <Link
          href="/laporan?tab=stok-ed"
          className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
        >
          Lihat Ringkasan ED
        </Link>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <ExpiredStockLoader />
      </Suspense>
    </div>
  );
}
