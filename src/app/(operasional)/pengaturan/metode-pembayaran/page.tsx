import { connection } from "next/server";
import { Suspense } from "react";
import { PaymentMethodsForm } from "@/components/settings/payment-methods-form";
import { TableSkeleton } from "@/components/ui/table-shell";
import { AccessDenied } from "@/components/layout/access-denied";
import { getPageApotekContext } from "@/lib/apotek-context";
import { hasRolePermission } from "@/lib/auth/permissions";
import {
  listCashAccounts,
  listPaymentMethodConfigs,
} from "@/server/finance/accounts";

async function PaymentMethodsLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  if (!hasRolePermission(ctx.user.role, "SETTINGS_MANAGE")) {
    return <AccessDenied role={ctx.user.role} requiredPermission="SETTINGS_MANAGE" />;
  }
  const [configs, accounts] = await Promise.all([
    listPaymentMethodConfigs(ctx),
    listCashAccounts(ctx),
  ]);

  return <PaymentMethodsForm initialConfigs={configs} accounts={accounts} />;
}

export default function MetodePembayaranPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          Metode Pembayaran &amp; Potongan MDR
        </h1>
        <p className="text-xs text-muted-foreground">
          Petakan setiap kanal pembayaran POS &amp; faktur ke akun kas/bank tujuan beserta persentase potongan biaya MDR.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={5} />}>
        <PaymentMethodsLoader />
      </Suspense>
    </div>
  );
}
