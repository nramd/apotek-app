import { connection } from "next/server";
import { Suspense } from "react";
import { TenantsManager } from "@/components/admin/tenants-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import {
  getPageApotekContext,
  requirePlatformAdmin,
} from "@/lib/apotek-context";
import { listAllTenants } from "@/server/admin/tenants";

async function TenantsLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  requirePlatformAdmin(ctx);
  const tenants = await listAllTenants();

  return <TenantsManager initialTenants={tenants} />;
}

export default function AdminTenantsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Panel Platform SaaS (Manajemen Tenant Apotek)
        </h1>
        <p className="text-xs text-slate-500">
          Kelola langganan apotek klien, buat akun tenant baru, perpanjang masa aktif, dan atur status akses.
        </p>
      </div>
      <Suspense fallback={<TableSkeleton rows={5} />}>
        <TenantsLoader />
      </Suspense>
    </div>
  );
}
