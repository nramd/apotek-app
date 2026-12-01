import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PrintReceiptView } from "@/components/selling/print-receipt-view";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { getSaleInvoiceDetail } from "@/server/selling/queries";
import { getApotekSettings } from "@/server/settings/queries";

async function ReceiptLoader({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await paramsPromise;
  const ctx = await getPageApotekContext();

  let sale;
  try {
    sale = await getSaleInvoiceDetail(ctx, id);
  } catch (err) {
    if (err instanceof AppError && err.status === 404) notFound();
    throw err;
  }

  const settings = await getApotekSettings(ctx);
  return <PrintReceiptView sale={sale} settings={settings} />;
}

export default function CetakStrukPage(
  props: PageProps<"/penjualan/[id]/struk">,
) {
  return (
    <Suspense fallback={<TableSkeleton rows={6} />}>
      <ReceiptLoader paramsPromise={props.params} />
    </Suspense>
  );
}
