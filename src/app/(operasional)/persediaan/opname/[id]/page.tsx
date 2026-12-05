import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { OpnameDetailEditor } from "@/components/inventory/opname-detail-editor";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { AppError } from "@/lib/api/errors";
import { getStockOpnameDetail } from "@/server/inventory/queries";

async function OpnameDetailLoader({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await paramsPromise;
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "INVENTORY_MUTATE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="INVENTORY_MUTATE" />;
  }

  let detail;
  try {
    detail = await getStockOpnameDetail(ctx, id);
  } catch (err) {
    if (err instanceof AppError && err.status === 404) {
      notFound();
    }
    throw err;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          href="/persediaan/opname"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-foreground-secondary shadow-2xs hover:bg-surface-subtle"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
            Detail Stok Opname: {detail.code}
          </h1>
          <p className="text-xs text-muted-foreground">
            Masukkan stok fisik hasil perhitungan per batch lalu finalisasi untuk menyesuaikan saldo sistem.
          </p>
        </div>
      </div>

      <OpnameDetailEditor initial={detail} />
    </div>
  );
}

export default function DetailStokOpnamePage(
  props: PageProps<"/persediaan/opname/[id]">,
) {
  return (
    <Suspense fallback={<TableSkeleton rows={6} />}>
      <OpnameDetailLoader paramsPromise={props.params} />
    </Suspense>
  );
}
