import { connection } from "next/server";
import { Suspense } from "react";
import { DiscountManager } from "@/components/promo/discount-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { listProductPromos } from "@/server/promo/discounts";
import {
  getWibTodayAndNextMonth,
  listPromoProductLookups,
} from "@/server/promo/lookups";

async function DiscountsLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "PROMO_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="PROMO_MANAGE" />;
  }
  const [promos, products] = await Promise.all([
    listProductPromos(ctx),
    listPromoProductLookups(ctx),
  ]);
  const { todayWib, nextMonthWib } = getWibTodayAndNextMonth();

  return (
    <DiscountManager
      initialPromos={promos}
      products={products}
      todayWib={todayWib}
      defaultEndWib={nextMonthWib}
    />
  );
}

export default function DiskonProdukPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Promo Diskon Produk
        </h1>
        <p className="text-xs text-muted-foreground">
          Atur promo potongan harga otomatis per produk atau kemasan saat memenuhi minimal kuantitas di Kasir POS.
        </p>
      </div>
      <Suspense fallback={<TableSkeleton rows={6} />}>
        <DiscountsLoader />
      </Suspense>
    </div>
  );
}
