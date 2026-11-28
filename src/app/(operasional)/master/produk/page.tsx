import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ProductFilters } from "@/components/products/product-filters";
import { ProductTable } from "@/components/products/product-table";
import { TableSkeleton } from "@/components/ui/table-shell";
import { productListQuery } from "@/lib/validation/product";

async function ProductListContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParamsPromise;
  const rawQ = typeof sp.q === "string" ? sp.q : "";
  const rawClass = typeof sp.classification === "string" ? sp.classification : "";
  const rawStock = typeof sp.stock === "string" ? sp.stock : "all";
  const rawPage = typeof sp.page === "string" ? sp.page : "1";

  const parsed = productListQuery.safeParse({
    q: rawQ || undefined,
    classification: rawClass || undefined,
    stock: rawStock || "all",
    page: rawPage,
  });

  const query = parsed.success
    ? parsed.data
    : { page: 1, pageSize: 25, stock: "all" as const };

  return (
    <div className="space-y-4">
      <ProductFilters
        initialQ={query.q ?? ""}
        initialClassification={query.classification ?? ""}
        initialStock={query.stock}
      />
      <ProductTable query={query} />
    </div>
  );
}

export default function MasterProdukPage(props: PageProps<"/master/produk">) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-heading">
            Master Produk & Katalog Obat
          </h1>
          <p className="text-xs text-slate-500">
            Kelola multi-satuan, harga bertingkat, lokasi rak, dan pantau total stok aktif FEFO.
          </p>
        </div>

        <Link
          href="/master/produk/baru"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary shadow-xs transition-colors px-3.5 text-xs font-semibold text-white hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" />
          Tambah Produk
        </Link>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <ProductListContent searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
