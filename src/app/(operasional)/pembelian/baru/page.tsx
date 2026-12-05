import { PurchaseOrderStatus } from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AccessDenied } from "@/components/layout/access-denied";
import { ProcurementStepsBar } from "@/components/purchasing/procurement-steps-bar";
import { PurchaseForm } from "@/components/purchasing/purchase-form";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import {
  getPurchaseOrderDetail,
  listPurchaseOrders,
} from "@/server/purchasing/orders";
import { getPurchaseFormLookups } from "@/server/purchasing/queries";

async function NewPurchaseLoader({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const [ctx, sp] = await Promise.all([
    getPageApotekContext(),
    searchParamsPromise,
  ]);
  if (!hasRolePermission(ctx.user.role, "PURCHASING_MANAGE")) {
    return (
      <AccessDenied
        role={ctx.user.role}
        requiredPermission="PURCHASING_MANAGE"
      />
    );
  }
  const poId = typeof sp.poId === "string" && sp.poId ? sp.poId : null;
  const [lookups, initialPo, allOrders] = await Promise.all([
    getPurchaseFormLookups(ctx),
    poId
      ? getPurchaseOrderDetail(ctx, poId).catch(() => null)
      : Promise.resolve(null),
    listPurchaseOrders(ctx),
  ]);

  const openOrders = allOrders.filter(
    (o) =>
      o.status === PurchaseOrderStatus.SENT ||
      o.status === PurchaseOrderStatus.PARTIAL_RECEIVED,
  );

  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  return (
    <div className="space-y-4">
      <ProcurementStepsBar active="receive" openPoCount={openOrders.length} />
      <PurchaseForm
        lookups={lookups}
        todayStr={todayStr}
        initialPo={initialPo}
        openOrders={openOrders}
      />
    </div>
  );
}

export default function TambahPembelianPage(
  props: PageProps<"/pembelian/baru">,
) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          href="/pembelian"
          aria-label="Kembali ke daftar pembelian"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-strong bg-surface text-foreground-secondary transition-colors hover:bg-muted"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
            Penerimaan Faktur Pembelian PBF
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Catat faktur supplier atau tarik langsung dari Surat Pesanan (PO) untuk membentuk batch stok FEFO &amp; memperbarui HNA.
          </p>
        </div>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <NewPurchaseLoader searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
