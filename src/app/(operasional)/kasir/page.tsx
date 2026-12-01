import { History, Pill } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { KasirPos } from "@/components/selling/kasir-pos";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { getKasirPosLookups } from "@/server/selling/queries";

async function KasirPosLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  const lookups = await getKasirPosLookups(ctx);
  return <KasirPos lookups={lookups} />;
}

export default function KasirPage() {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-heading">
            Kasir POS FEFO
          </h1>
          <p className="text-xs text-slate-500">
            Validasi harga grosir/HET di server dan pemotongan batch kedaluwarsa terdekat secara atomik.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/resep/baru"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
          >
            <Pill className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Input Resep
          </Link>
          <Link
            href="/penjualan"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
          >
            <History className="h-3.5 w-3.5 text-heading" aria-hidden="true" />
            Riwayat Penjualan
          </Link>
        </div>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <KasirPosLoader />
      </Suspense>
    </div>
  );
}
