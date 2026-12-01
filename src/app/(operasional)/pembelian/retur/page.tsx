import { connection } from "next/server";
import { Suspense } from "react";
import { PurchaseReturnManager } from "@/components/purchasing/purchase-return-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import {
  listPurchaseReturns,
  listReturnablePurchaseInvoices,
} from "@/server/purchasing/returns";

async function PurchaseReturnsLoader({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const [ctx, sp] = await Promise.all([getApotekContext(), searchParamsPromise]);
  const [returns, returnable] = await Promise.all([
    listPurchaseReturns(ctx),
    listReturnablePurchaseInvoices(ctx),
  ]);
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const initialInvoiceId =
    typeof sp.invoiceId === "string" && sp.invoiceId ? sp.invoiceId : undefined;

  return (
    <PurchaseReturnManager
      initialReturns={returns}
      returnableInvoices={returnable}
      todayStr={todayStr}
      initialInvoiceId={initialInvoiceId}
    />
  );
}

export default function ReturPembelianPage(
  props: PageProps<"/pembelian/retur">,
) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Retur Pembelian ke Supplier / PBF
        </h1>
        <p className="text-xs text-slate-500">
          Kembalikan barang batch tertentu ke supplier, catat mutasi PURCHASE_RETURN_OUT, dan sesuaikan nota kredit / kas.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <PurchaseReturnsLoader searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
