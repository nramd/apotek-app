import { connection } from "next/server";
import { Suspense } from "react";
import { PayablesManager } from "@/components/finance/payables-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { listCashAccounts } from "@/server/finance/accounts";
import { listPayables } from "@/server/finance/payables";

async function PayablesLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "FINANCE_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="FINANCE_MANAGE" />;
  }
  const [data, accounts] = await Promise.all([
    listPayables(ctx),
    listCashAccounts(ctx),
  ]);
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  return (
    <PayablesManager
      invoices={data.invoices}
      payments={data.payments}
      summary={data.summary}
      accounts={accounts}
      todayStr={todayStr}
    />
  );
}

export default function UtangUsahaPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Utang Usaha ke Supplier / PBF (Account Payable)
        </h1>
        <p className="text-xs text-muted-foreground">
          Pantau faktur pembelian kredit jatuh tempo, catat cicilan/pelunasan, dan potong saldo akun kas secara atomik.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <PayablesLoader />
      </Suspense>
    </div>
  );
}
