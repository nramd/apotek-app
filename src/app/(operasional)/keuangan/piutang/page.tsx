import { connection } from "next/server";
import { Suspense } from "react";
import { ReceivablesManager } from "@/components/finance/receivables-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { listCashAccounts } from "@/server/finance/accounts";
import { listReceivables } from "@/server/finance/receivables";

async function ReceivablesLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "FINANCE_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="FINANCE_MANAGE" />;
  }
  const [data, accounts] = await Promise.all([
    listReceivables(ctx),
    listCashAccounts(ctx),
  ]);
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  return (
    <ReceivablesManager
      invoices={data.invoices}
      payments={data.payments}
      summary={data.summary}
      accounts={accounts}
      todayStr={todayStr}
    />
  );
}

export default function PiutangUsahaPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Piutang Usaha Pelanggan (Account Receivable)
        </h1>
        <p className="text-xs text-muted-foreground">
          Pantau tagihan penjualan kredit, cetak Tanda Terima Penagihan (TTP), terima pelunasan, dan pulihkan limit piutang pelanggan.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <ReceivablesLoader />
      </Suspense>
    </div>
  );
}
