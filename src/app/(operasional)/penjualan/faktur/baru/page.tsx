import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { B2bInvoiceForm } from "@/components/selling/b2b-invoice-form";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { getKasirPosLookups } from "@/server/selling/queries";

async function B2bLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  const lookups = await getKasirPosLookups(ctx);
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  return <B2bInvoiceForm lookups={lookups} todayStr={todayStr} />;
}

export default function FakturPenjualanB2bPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          href="/penjualan"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-heading">
            Faktur Penjualan B2B / Kredit
          </h1>
          <p className="text-xs text-slate-500">
            Terbitkan faktur penjualan kredit dengan jatuh tempo (TOP), DP opsional, dan alokasi FEFO atomik.
          </p>
        </div>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <B2bLoader />
      </Suspense>
    </div>
  );
}
