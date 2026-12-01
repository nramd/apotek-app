import { connection } from "next/server";
import { Suspense } from "react";
import { BundleManager } from "@/components/promo/bundle-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import { listProductBundles } from "@/server/promo/bundles";
import {
  getWibTodayAndNextMonth,
  listPromoProductLookups,
} from "@/server/promo/lookups";

async function BundlesLoader() {
  await connection();
  const ctx = await getApotekContext();
  const [bundles, products] = await Promise.all([
    listProductBundles(ctx),
    listPromoProductLookups(ctx),
  ]);
  const { todayWib } = getWibTodayAndNextMonth();

  return (
    <BundleManager
      initialBundles={bundles}
      products={products}
      todayWib={todayWib}
    />
  );
}

export default function PaketBundlingPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Paket &amp; Bundling Produk
        </h1>
        <p className="text-xs text-slate-500">
          Kelola paket penjualan bundling dengan harga spesial dan alokasi stok FEFO otomatis per komponen.
        </p>
      </div>
      <Suspense fallback={<TableSkeleton rows={6} />}>
        <BundlesLoader />
      </Suspense>
    </div>
  );
}
