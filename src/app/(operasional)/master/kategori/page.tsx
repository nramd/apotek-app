import { connection } from "next/server";
import { Suspense } from "react";
import { CategoryManager } from "@/components/master/category-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { listCategories } from "@/server/master/queries";

async function CategoryLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "MASTER_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="MASTER_MANAGE" />;
  }
  const items = await listCategories(ctx);
  return <CategoryManager initialItems={items} />;
}

export default function MasterKategoriPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Master Kategori Produk
        </h1>
        <p className="text-xs text-muted-foreground">
          Kelola kelompok farmakologi atau kategori produk untuk pengelompokan katalog dan filter laporan.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <CategoryLoader />
      </Suspense>
    </div>
  );
}
