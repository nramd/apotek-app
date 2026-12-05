import { connection } from "next/server";
import { Suspense } from "react";
import { CashAccountsManager } from "@/components/finance/cash-accounts-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { listCashAccounts } from "@/server/finance/accounts";

async function CashAccountsLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "FINANCE_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="FINANCE_MANAGE" />;
  }
  const accounts = await listCashAccounts(ctx);
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  return (
    <CashAccountsManager initialAccounts={accounts} todayStr={todayStr} />
  );
}

export default function AkunKasPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Akun Kas, Rekening Bank &amp; Transfer Saldo
        </h1>
        <p className="text-xs text-muted-foreground">
          Kelola saldo kas tunai, rekening bank, dompet digital QRIS/EDC, dan perpindahan dana antar kas.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={4} />}>
        <CashAccountsLoader />
      </Suspense>
    </div>
  );
}
