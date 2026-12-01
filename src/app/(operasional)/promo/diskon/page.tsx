import { connection } from "next/server";
import { Suspense } from "react";
import { DiscountManager } from "@/components/promo/discount-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import { listProductPromos } from "@/server/promo/discounts";
import {
  getWibTodayAndNextMonth,
  listPromoProductLookups,
} from "@/server/promo/lookups";

async function DiscountsLoader() {
  await connection();
  const ctx = await getApotekContext();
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
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Promo Diskon Produk
        </h1>
        <p className="text-xs text-slate-500">
          Atur promo potongan harga otomatis per produk atau kemasan saat memenuhi minimal kuantitas di Kasir POS.
        </p>
      </div>
      <Suspense fallback={<TableSkeleton rows={6} />}>
        <DiscountsLoader />
      </Suspense>
    </div>
  );
}
