import { Barcode, FileSpreadsheet, Plus } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AccessDenied } from "@/components/layout/access-denied";
import { ProductFilters } from "@/components/products/product-filters";
import { ProductTable } from "@/components/products/product-table";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { productListQuery } from "@/lib/validation/product";
import { getProductConditionSummary } from "@/server/inventory/queries";

async function ProductConditionBar() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "MASTER_MANAGE")) {
    return null;
  }
  const cond = await getProductConditionSummary(ctx);

  return (
    <section className="erp-card p-4">
      <div className="mb-2.5 flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wider text-heading">
          Kondisi Produk
        </h2>
        <span className="text-[11px] text-slate-400">
          Ringkasan status penjualan &amp; persediaan katalog
        </span>
      </div>
      <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-center justify-between rounded-lg bg-surface-subtle px-3 py-2">
          <span className="text-slate-600">Produk Dijual</span>
          <span className="font-bold tabular-nums text-primary">
            {cond.sellableCount} produk
          </span>
        </div>
        <div className="flex items-center justify-between rounded-lg bg-surface-subtle px-3 py-2">
          <span className="text-slate-600">Produk Tidak Dijual</span>
          <span className="font-bold tabular-nums text-slate-700">
            {cond.notSellableCount} produk
          </span>
        </div>
        <Link
          href="/master/produk?stock=low"
          className="flex items-center justify-between rounded-lg bg-amber-50/70 px-3 py-2 transition-colors hover:bg-amber-100/70"
        >
          <span className="text-amber-900">Stok Hampir Habis</span>
          <span className="font-bold tabular-nums text-amber-800">
            {cond.lowStockCount} produk
          </span>
        </Link>
        <Link
          href="/master/produk?stock=empty"
          className="flex items-center justify-between rounded-lg bg-rose-50/70 px-3 py-2 transition-colors hover:bg-rose-100/70"
        >
          <span className="text-rose-900">Stok Habis (0)</span>
          <span className="font-bold tabular-nums text-rose-700">
            {cond.outOfStockCount} produk
          </span>
        </Link>
      </div>
    </section>
  );
}

async function ProductListContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "MASTER_MANAGE")) {
    return (
      <AccessDenied
        role={ctx.user.role}
        requiredPermission="MASTER_MANAGE"
      />
    );
  }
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
      <ProductConditionBar />
    </div>
  );
}

export default function MasterProdukPage(props: PageProps<"/master/produk">) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-heading">
            Master Produk &amp; Katalog Obat
          </h1>
          <p className="text-xs text-slate-500">
            Kelola multi-satuan, harga bertingkat, lokasi rak, dan pantau total stok aktif FEFO.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/master/produk/import"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-primary" />
            Import CSV/Excel
          </Link>
          <Link
            href="/master/produk/barcode"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50"
          >
            <Barcode className="h-4 w-4 text-heading" />
            Cetak Barcode
          </Link>
          <Link
            href="/master/produk/baru"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" />
            Tambah Produk
          </Link>
        </div>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <ProductListContent searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
