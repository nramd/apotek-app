import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AccessDenied } from "@/components/layout/access-denied";
import { PurchaseForm } from "@/components/purchasing/purchase-form";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { getPurchaseOrderDetail } from "@/server/purchasing/orders";
import { getPurchaseFormLookups } from "@/server/purchasing/queries";

async function NewPurchaseLoader({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await connection();
  const [ctx, sp] = await Promise.all([getPageApotekContext(), searchParamsPromise]);
  if (!hasRolePermission(ctx.user.role, "PURCHASING_MANAGE")) {
    return (
      <AccessDenied
        role={ctx.user.role}
        requiredPermission="PURCHASING_MANAGE"
      />
    );
  }
  const poId = typeof sp.poId === "string" && sp.poId ? sp.poId : null;
  const [lookups, initialPo] = await Promise.all([
    getPurchaseFormLookups(ctx),
    poId ? getPurchaseOrderDetail(ctx, poId).catch(() => null) : Promise.resolve(null),
  ]);
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  return (
    <PurchaseForm lookups={lookups} todayStr={todayStr} initialPo={initialPo} />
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
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white shadow-2xs transition-colors text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-heading">
            Penerimaan Faktur Pembelian Baru
          </h1>
          <p className="text-xs text-slate-500">
            Input faktur dari supplier/PBF untuk membentuk batch stok FEFO baru atau simpan sebagai Draft.
          </p>
        </div>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <NewPurchaseLoader searchParamsPromise={props.searchParams} />
      </Suspense>
    </div>
  );
}
