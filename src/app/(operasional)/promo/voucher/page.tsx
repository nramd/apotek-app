import { connection } from "next/server";
import { Suspense } from "react";
import { VoucherManager } from "@/components/promo/voucher-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { getWibTodayAndNextMonth } from "@/server/promo/lookups";
import { listVouchers } from "@/server/promo/vouchers";

async function VouchersLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "PROMO_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="PROMO_MANAGE" />;
  }
  const vouchers = await listVouchers(ctx);
  const { todayWib, nextMonthWib } = getWibTodayAndNextMonth();

  return (
    <VoucherManager
      initialVouchers={vouchers}
      todayWib={todayWib}
      defaultEndWib={nextMonthWib}
    />
  );
}

export default function VoucherDiskonPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Voucher Diskon Belanja
        </h1>
        <p className="text-xs text-muted-foreground">
          Buat kode voucher potongan persentase atau nominal dengan batas minimal belanja, kuota, dan syarat pasien/member.
        </p>
      </div>
      <Suspense fallback={<TableSkeleton rows={6} />}>
        <VouchersLoader />
      </Suspense>
    </div>
  );
}
