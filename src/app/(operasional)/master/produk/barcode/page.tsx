import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BarcodePrintStudio } from "@/components/products/barcode-print-studio";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { listProductsForBarcode } from "@/server/inventory/queries";

async function BarcodeLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "MASTER_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="MASTER_MANAGE" />;
  }
  const products = await listProductsForBarcode(ctx);
  return <BarcodePrintStudio products={products} />;
}

export default function CetakBarcodePage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <Link
            href="/master/produk"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-foreground-secondary shadow-2xs hover:bg-surface-subtle"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
              Cetak Label Barcode Produk
            </h1>
            <p className="text-xs text-muted-foreground">
              Pilih produk dan jumlah label untuk dicetak beserta harga jual dan lokasi rak.
            </p>
          </div>
        </div>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <BarcodeLoader />
      </Suspense>
    </div>
  );
}
