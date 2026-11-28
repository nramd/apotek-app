import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ProductForm } from "@/components/products/product-form";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import { getProductFormLookups } from "@/server/products/queries";

async function NewProductFormLoader() {
  await connection();
  const ctx = await getApotekContext();
  const lookups = await getProductFormLookups(ctx);
  return <ProductForm mode="create" lookups={lookups} />;
}

export default function TambahProdukPage() {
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
            Tambah Produk Baru
          </h1>
          <p className="text-xs text-slate-500">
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
