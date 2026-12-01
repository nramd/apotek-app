import { connection } from "next/server";
import { Suspense } from "react";
import { PurchaseOrderManager } from "@/components/purchasing/po-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { listPurchaseOrders } from "@/server/purchasing/orders";
import { getPurchaseFormLookups } from "@/server/purchasing/queries";

async function PurchaseOrdersLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "PURCHASING_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="PURCHASING_MANAGE" />;
  }
  const [orders, lookups] = await Promise.all([
    listPurchaseOrders(ctx),
    getPurchaseFormLookups(ctx),
  ]);
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  return (
    <PurchaseOrderManager
      initialOrders={orders}
      lookups={lookups}
      todayStr={todayStr}
    />
  );
}

export default function PesananPembelianPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Pesanan Pembelian &amp; Surat Pesanan (PO/SP)
        </h1>
        <p className="text-xs text-slate-500">
          Kelola Surat Pesanan Reguler, Prekursor, OOT, Psikotropika, dan Narkotika beserta konversi langsung ke Faktur Pembelian.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <PurchaseOrdersLoader />
      </Suspense>
    </div>
  );
}
