import { connection } from "next/server";
import { Suspense } from "react";
import { AccessDenied } from "@/components/layout/access-denied";
import { UsersManager } from "@/components/settings/users-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { listTenantUsers } from "@/server/auth/service";

async function UsersLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "USERS_MANAGE")) {
    return (
      <AccessDenied
        role={ctx.user.role}
        requiredPermission="USERS_MANAGE"
      />
    );
  }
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
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Manajemen Pengguna &amp; Role Apotek
        </h1>
        <p className="text-xs text-muted-foreground">
          Kelola akun staf (OWNER, APOTEKER, KASIR) sesuai batas kuota paket apotek Anda.
        </p>
      </div>
      <Suspense fallback={<TableSkeleton rows={5} />}>
        <UsersLoader />
      </Suspense>
    </div>
  );
}
