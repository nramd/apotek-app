import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ConcoctionTemplateManager } from "@/components/prescriptions/concoction-template-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { getPrescriptionFormLookups } from "@/server/prescriptions/queries";

async function RacikanLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  const lookups = await getPrescriptionFormLookups(ctx);
  return (
    <ConcoctionTemplateManager
      templates={lookups.templates}
      products={lookups.products}
    />
  );
}

export default function TemplateRacikanPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          href="/resep"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white shadow-2xs transition-colors text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-heading">
            Template Racikan Master
          </h1>
          <p className="text-xs text-slate-500">
            Kelola formula racikan standar apotek untuk mempercepat input resep.
          </p>
        </div>
      </div>

      <Suspense fallback={<TableSkeleton rows={5} />}>
        <RacikanLoader />
      </Suspense>
    </div>
  );
}
