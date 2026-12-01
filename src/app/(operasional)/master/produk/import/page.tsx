import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AccessDenied } from "@/components/layout/access-denied";
import { ProductImportWizard } from "@/components/products/product-import-wizard";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { listWarehouses } from "@/server/master/queries";

async function ProductImportLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "MASTER_MANAGE")) {
    return (
      <AccessDenied role={ctx.user.role} requiredPermission="MASTER_MANAGE" />
    );
  }

  const warehouses = await listWarehouses(ctx);
  return (
    <ProductImportWizard
      warehouses={warehouses}
      defaultWarehouseId={ctx.warehouse.id}
    />
  );
}

export default function ImportProdukPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          href="/master/produk"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-2xs transition-colors hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-heading">
            Import Master Obat &amp; Saldo Awal (CSV / Excel)
          </h1>
          <p className="text-xs text-slate-500">
            Impor ratusan SKU obat sekaligus beserta harga beli, harga jual, satuan dasar, dan batch stok awal FEFO.
          </p>
        </div>
      </div>

      <Suspense fallback={<TableSkeleton rows={5} />}>
        <ProductImportLoader />
      </Suspense>
    </div>
  );
}
