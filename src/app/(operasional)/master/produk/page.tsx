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
    <section className="grid gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-4">
      <Link
        href="/master/produk"
        className="erp-card flex items-center justify-between px-4 py-3 transition-colors hover:border-border-strong hover:bg-surface-subtle"
      >
        <span className="font-medium text-muted-foreground">Produk Aktif Dijual</span>
        <span className="text-sm font-bold tabular-nums text-status-success">
          {cond.sellableCount} SKU
        </span>
      </Link>
      <Link
        href="/master/produk?stock=low"
        className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 transition-colors hover:bg-amber-100/70"
      >
        <span className="font-medium text-amber-900">Stok Menipis</span>
        <span className="text-sm font-bold tabular-nums text-amber-800">
          {cond.lowStockCount} SKU
        </span>
      </Link>
      <Link
        href="/master/produk?stock=empty"
        className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 transition-colors hover:bg-rose-100/70"
      >
        <span className="font-medium text-rose-900">Stok Kosong (0)</span>
        <span className="text-sm font-bold tabular-nums text-rose-700">
          {cond.outOfStockCount} SKU
        </span>
      </Link>
      <div className="flex items-center justify-between rounded-xl border border-border bg-surface-subtle px-3.5 py-2.5">
        <span className="font-medium text-muted-foreground">Produk Non-Aktif</span>
        <span className="text-sm font-bold tabular-nums text-foreground-secondary">
          {cond.notSellableCount} SKU
        </span>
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
    <div className="space-y-3.5">
      <ProductConditionBar />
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
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
            Master Obat &amp; Katalog Produk
          </h1>
          <p className="mt-1 max-w-xl text-[13px] text-muted-foreground">
            Pantau golongan obat, stok multi-satuan, HNA &amp; harga jual, serta buka kartu stok batch FEFO tanpa meninggalkan tabel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/analisis/defecta"
            className="inline-flex h-9.5 items-center gap-1.5 rounded-[10px] border border-border-strong bg-surface px-3.5 text-[13px] font-semibold text-foreground transition-colors hover:bg-surface-subtle"
          >
            Cek Defecta
          </Link>
          <Link
            href="/master/produk/import"
            className="inline-flex h-9.5 items-center gap-1.5 rounded-[10px] border border-border-strong bg-surface px-3.5 text-[13px] font-semibold text-foreground transition-colors hover:bg-surface-subtle"
          >
            <FileSpreadsheet className="h-4 w-4 text-primary" aria-hidden="true" />
            Import CSV/Excel
          </Link>
          <Link
            href="/master/produk/barcode"
            className="inline-flex h-9.5 items-center gap-1.5 rounded-[10px] border border-border-strong bg-surface px-3.5 text-[13px] font-semibold text-foreground transition-colors hover:bg-surface-subtle"
          >
            <Barcode className="h-4 w-4 text-foreground-secondary" aria-hidden="true" />
            Cetak Barcode
          </Link>
          <Link
            href="/master/produk/baru"
            className="inline-flex h-9.5 items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-semibold text-primary-foreground shadow-[0_1px_2px_rgba(103,61,230,0.2)] transition-colors hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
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
