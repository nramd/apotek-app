import { connection } from "next/server";
import { Suspense } from "react";
import { LostSalesManager } from "@/components/selling/lost-sales-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { listLostSales } from "@/server/selling/lost-sales";
import { getKasirPosLookups } from "@/server/selling/queries";

async function LostSalesLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  const [lostData, lookups] = await Promise.all([
    listLostSales(ctx),
    getKasirPosLookups(ctx),
  ]);

  return (
    <LostSalesManager
      initialItems={lostData.items}
      summary={lostData.summary}
      products={lookups.products}
      customers={lookups.customers}
    />
  );
}

export default function PenjualanTertolakPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Penjualan Tertolak (Lost Sales)
        </h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Rekam permintaan obat yang tidak dapat dilayani (stok kosong atau belum tersedia) sebagai bahan evaluasi pengadaan.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <LostSalesLoader />
      </Suspense>
    </div>
  );
}
