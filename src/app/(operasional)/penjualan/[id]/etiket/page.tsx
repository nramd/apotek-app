import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PrintEtiquetteView } from "@/components/selling/print-etiquette-view";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { getSaleInvoiceDetail } from "@/server/selling/queries";
import { getApotekSettings } from "@/server/settings/queries";

async function EtiquetteLoader({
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
  return <PrintEtiquetteView sale={sale} settings={settings} />;
}

export default function CetakEtiketPage(
  props: PageProps<"/penjualan/[id]/etiket">,
) {
  return (
    <Suspense fallback={<TableSkeleton rows={6} />}>
      <EtiquetteLoader paramsPromise={props.params} />
    </Suspense>
  );
}
