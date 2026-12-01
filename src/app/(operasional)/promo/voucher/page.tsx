import { connection } from "next/server";
import { Suspense } from "react";
import { VoucherManager } from "@/components/promo/voucher-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import { getWibTodayAndNextMonth } from "@/server/promo/lookups";
import { listVouchers } from "@/server/promo/vouchers";

async function VouchersLoader() {
  await connection();
  const ctx = await getApotekContext();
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
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Voucher Diskon Belanja
        </h1>
        <p className="text-xs text-slate-500">
          Buat kode voucher potongan persentase atau nominal dengan batas minimal belanja, kuota, dan syarat pasien/member.
        </p>
      </div>
      <Suspense fallback={<TableSkeleton rows={6} />}>
        <VouchersLoader />
      </Suspense>
    </div>
  );
}
