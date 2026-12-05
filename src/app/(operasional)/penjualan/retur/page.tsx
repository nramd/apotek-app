import { connection } from "next/server";
import { Suspense } from "react";
import { SaleReturnManager } from "@/components/selling/sale-return-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import {
  listReturnableSaleInvoices,
  listSaleReturns,
} from "@/server/selling/returns";

async function SaleReturnsLoader({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const [ctx, sp] = await Promise.all([getPageApotekContext(), searchParamsPromise]);
  const [returns, returnable] = await Promise.all([
    listSaleReturns(ctx),
    listReturnableSaleInvoices(ctx),
  ]);
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const initialSaleId =
    typeof sp.saleId === "string" && sp.saleId ? sp.saleId : undefined;

  return (
    <SaleReturnManager
      initialReturns={returns}
      returnableSales={returnable}
      todayStr={todayStr}
      initialSaleId={initialSaleId}
    />
  );
}

export default function ReturPenjualanPage(
  props: PageProps<"/penjualan/retur">,
) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Retur Penjualan Pelanggan
        </h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Catat pengembalian obat dari pasien, pulihkan saldo batch stok (SALE_RETURN_IN), dan sesuaikan kas / piutang.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <SaleReturnsLoader searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
