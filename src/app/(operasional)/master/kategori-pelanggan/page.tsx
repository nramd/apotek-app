import { connection } from "next/server";
import { Suspense } from "react";
import { CustomerCategoryManager } from "@/components/master/customer-category-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { listCustomerCategories } from "@/server/master/queries";

async function CustomerCategoryLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "MASTER_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="MASTER_MANAGE" />;
  }
  const items = await listCustomerCategories(ctx);
  return <CustomerCategoryManager initialItems={items} />;
}

export default function MasterKategoriPelangganPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Master Kategori Pelanggan / Member
        </h1>
        <p className="text-xs text-muted-foreground">
          Kelola kode tier keanggotaan (mis. UMUM, MEMBER, VIP) yang dipakai pada profil pasien dan tier harga jual produk.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <CustomerCategoryLoader />
      </Suspense>
    </div>
  );
}
