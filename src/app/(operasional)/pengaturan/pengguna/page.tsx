import { ApotekRole } from "@prisma/client";
import { connection } from "next/server";
import { Suspense } from "react";
import { UsersManager } from "@/components/settings/users-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext, requireRole } from "@/lib/apotek-context";
import { listTenantUsers } from "@/server/auth/service";

async function UsersLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  requireRole(ctx, [ApotekRole.OWNER]);
  const users = await listTenantUsers(ctx);

  return (
    <UsersManager
      initialUsers={users}
      maxUsers={ctx.apotek.maxUsers}
      currentUserId={ctx.user.id}
    />
  );
}

export default function PenggunaPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Manajemen Pengguna &amp; Role Apotek
        </h1>
        <p className="text-xs text-slate-500">
          Kelola akun staf (OWNER, APOTEKER, KASIR) sesuai batas kuota paket apotek Anda.
        </p>
      </div>
      <Suspense fallback={<TableSkeleton rows={5} />}>
        <UsersLoader />
      </Suspense>
    </div>
  );
}
