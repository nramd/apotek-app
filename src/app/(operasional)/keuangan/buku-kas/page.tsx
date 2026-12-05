import { connection } from "next/server";
import { Suspense } from "react";
import { CashbookManager } from "@/components/finance/cashbook-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import { listCashAccounts } from "@/server/finance/accounts";
import { listCashTransactions } from "@/server/finance/cashbook";

async function CashbookLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "FINANCE_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="FINANCE_MANAGE" />;
  }
  const [cashbook, accounts] = await Promise.all([
    listCashTransactions(ctx),
    listCashAccounts(ctx),
  ]);
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  return (
    <CashbookManager
      initialItems={cashbook.items}
      initialSummary={cashbook.summary}
      accounts={accounts}
      todayStr={todayStr}
    />
  );
}

export default function BukuKasPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Buku Kas &amp; Beban Operasional
        </h1>
        <p className="text-xs text-muted-foreground">
          Catatan arus kas otomatis dari penjualan/pembelian/pelunasan serta input beban operasional harian apotek.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <CashbookLoader />
      </Suspense>
    </div>
  );
}
