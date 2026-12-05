import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ProductForm } from "@/components/products/product-form";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { getProductFormLookups } from "@/server/products/queries";

async function NewProductFormLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "MASTER_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="MASTER_MANAGE" />;
  }
  const lookups = await getProductFormLookups(ctx);
  return <ProductForm mode="create" lookups={lookups} />;
}

export default function TambahProdukPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          href="/master/produk"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface shadow-2xs transition-colors text-foreground-secondary hover:bg-surface-subtle"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
            Tambah Produk Baru
          </h1>
          <p className="text-xs text-muted-foreground">
            Lengkapi identitas obat, multi-satuan, serta tier harga jual.
          </p>
        </div>
      </div>

      <Suspense fallback={<TableSkeleton rows={5} />}>
        <NewProductFormLoader />
      </Suspense>
    </div>
  );
}
