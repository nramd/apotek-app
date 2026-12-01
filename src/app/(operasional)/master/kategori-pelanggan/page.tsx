import { connection } from "next/server";
import { Suspense } from "react";
import { CustomerCategoryManager } from "@/components/master/customer-category-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import { listCustomerCategories } from "@/server/master/queries";

async function CustomerCategoryLoader() {
  await connection();
  const ctx = await getApotekContext();
  const items = await listCustomerCategories(ctx);
  return <CustomerCategoryManager initialItems={items} />;
}

export default function MasterKategoriPelangganPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Master Kategori Pelanggan / Member
        </h1>
        <p className="text-xs text-slate-500">
          Kelola kode tier keanggotaan (mis. UMUM, MEMBER, VIP) yang dipakai pada profil pasien dan tier harga jual produk.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <CustomerCategoryLoader />
      </Suspense>
    </div>
  );
}
