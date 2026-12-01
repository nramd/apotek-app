import { connection } from "next/server";
import { Suspense } from "react";
import { CategoryManager } from "@/components/master/category-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import { listCategories } from "@/server/master/queries";

async function CategoryLoader() {
  await connection();
  const ctx = await getApotekContext();
  const items = await listCategories(ctx);
  return <CategoryManager initialItems={items} />;
}

export default function MasterKategoriPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Master Kategori Produk
        </h1>
        <p className="text-xs text-slate-500">
          Kelola kelompok farmakologi atau kategori produk untuk pengelompokan katalog dan filter laporan.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <CategoryLoader />
      </Suspense>
    </div>
  );
}
