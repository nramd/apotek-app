import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ProductForm } from "@/components/products/product-form";
import { StockLotsPanel } from "@/components/products/stock-lots-panel";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { AppError } from "@/lib/api/errors";
import {
  getProductDetail,
  getProductFormLookups,
} from "@/server/products/queries";

async function EditProductLoader({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await paramsPromise;
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "MASTER_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="MASTER_MANAGE" />;
  }

  let product;
  try {
    product = await getProductDetail(ctx, id);
  } catch (err) {
    if (err instanceof AppError && err.status === 404) {
      notFound();
    }
    throw err;
  }

  const lookups = await getProductFormLookups(ctx);
  const defaultUnit = product.units.find((u) => u.isDefault) ?? product.units[0];

  return (
    <div className="space-y-6">
      <StockLotsPanel
        lots={product.stockLots}
        defaultUnitLabel={defaultUnit?.label ?? "Unit"}
      />
      <ProductForm mode="edit" lookups={lookups} product={product} />
    </div>
  );
}

export default function EditProdukPage(props: PageProps<"/master/produk/[id]">) {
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
            Detail & Edit Produk
          </h1>
          <p className="text-xs text-muted-foreground">
            Perbarui informasi produk, satuan, harga jual, dan pantau batch stok FEFO.
          </p>
        </div>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <EditProductLoader paramsPromise={props.params} />
      </Suspense>
    </div>
  );
}
