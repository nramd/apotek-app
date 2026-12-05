import { connection } from "next/server";
import { Suspense } from "react";
import { BundleManager } from "@/components/promo/bundle-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { listProductBundles } from "@/server/promo/bundles";
import {
  getWibTodayAndNextMonth,
  listPromoProductLookups,
} from "@/server/promo/lookups";

async function BundlesLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "PROMO_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="PROMO_MANAGE" />;
  }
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
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Paket &amp; Bundling Produk
        </h1>
        <p className="text-xs text-muted-foreground">
          Kelola paket penjualan bundling dengan harga spesial dan alokasi stok FEFO otomatis per komponen.
        </p>
      </div>
      <Suspense fallback={<TableSkeleton rows={6} />}>
        <BundlesLoader />
      </Suspense>
    </div>
  );
}
