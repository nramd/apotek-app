import { connection } from "next/server";
import { Suspense } from "react";
import { UnitManager } from "@/components/master/unit-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { listUnitCatalogs } from "@/server/master/queries";

async function UnitLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "MASTER_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="MASTER_MANAGE" />;
  }
  const items = await listUnitCatalogs(ctx);
  return <UnitManager initialItems={items} />;
}

export default function MasterSatuanPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Master Satuan Kemasan
        </h1>
        <p className="text-xs text-muted-foreground">
          Katalog satuan baku (Strip, Box, Botol, Tablet, Tube, dll.) yang muncul sebagai rekomendasi saat input multi-satuan produk.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <UnitLoader />
      </Suspense>
    </div>
  );
}
