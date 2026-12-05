import { connection } from "next/server";
import { Suspense } from "react";
import { AccessDenied } from "@/components/layout/access-denied";
import { PurchaseOrderManager } from "@/components/purchasing/po-manager";
import { ProcurementStepsBar } from "@/components/purchasing/procurement-steps-bar";
import { TableSkeleton } from "@/components/ui/table-shell";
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

  const openCount = orders.filter(
    (o) => o.status === "SENT" || o.status === "PARTIAL_RECEIVED",
  ).length;

  return (
    <div className="space-y-4">
      <ProcurementStepsBar active="orders" openPoCount={openCount} />
      <PurchaseOrderManager
        initialOrders={orders}
        lookups={lookups}
        todayStr={todayStr}
      />
    </div>
  );
}

export default function PesananPembelianPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Pesanan Pembelian &amp; Surat Pesanan (PO/SP)
        </h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Terbitkan Surat Pesanan Reguler, Prekursor, OOT, Psikotropika, dan Narkotika beserta konversi 1-klik ke Penerimaan Faktur PBF.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <PurchaseOrdersLoader />
      </Suspense>
    </div>
  );
}
