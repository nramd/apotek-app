import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ProductForm } from "@/components/products/product-form";
import { StockLotsPanel } from "@/components/products/stock-lots-panel";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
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
  const ctx = await getApotekContext();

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
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white shadow-2xs transition-colors text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-heading">
            Detail & Edit Produk
          </h1>
          <p className="text-xs text-slate-500">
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
