import { connection } from "next/server";
import { Suspense } from "react";
import { PaymentMethodsForm } from "@/components/settings/payment-methods-form";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getApotekContext } from "@/lib/apotek-context";
import {
  listCashAccounts,
  listPaymentMethodConfigs,
} from "@/server/finance/accounts";

async function PaymentMethodsLoader() {
  await connection();
  const ctx = await getApotekContext();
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
        <h1 className="text-xl font-bold tracking-tight text-heading">
          Metode Pembayaran &amp; Potongan MDR
        </h1>
        <p className="text-xs text-slate-500">
          Petakan setiap kanal pembayaran POS &amp; faktur ke akun kas/bank tujuan beserta persentase potongan biaya MDR.
        </p>
      </div>

      <Suspense fallback={<TableSkeleton rows={5} />}>
        <PaymentMethodsLoader />
      </Suspense>
    </div>
  );
}
