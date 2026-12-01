import { connection } from "next/server";
import { Suspense } from "react";
import { CashAccountsManager } from "@/components/finance/cash-accounts-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import { listCashAccounts } from "@/server/finance/accounts";

async function CashAccountsLoader() {
  await connection();
  const ctx = await getApotekContext();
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
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Akun Kas, Rekening Bank &amp; Transfer Saldo
        </h1>
        <p className="text-xs text-slate-500">
          Kelola saldo kas tunai, rekening bank, dompet digital QRIS/EDC, dan perpindahan dana antar kas.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={4} />}>
        <CashAccountsLoader />
      </Suspense>
    </div>
  );
}
