import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { SessionManager } from "@/components/sessions/session-manager";
import { TableSkeleton } from "@/components/ui/table-shell";
import { getPageApotekContext } from "@/lib/apotek-context";
import { getSessionDashboard } from "@/server/sessions/queries";

async function SessionLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  const initial = await getSessionDashboard(ctx);
  return <SessionManager initial={initial} />;
}

export default function KasirSesiPage() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-heading">
            Manajemen Sesi / Shift Kasir
          </h1>
          <p className="text-xs text-muted-foreground">
            Buka shift kasir dengan modal awal laci, pantau penerimaan per kanal bayar, dan tutup shift dengan hitung selisih kas.
          </p>
        </div>

        <Link
          href="/kasir"
          className="inline-flex h-9 items-center rounded-lg bg-primary px-3.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-primary-hover"
        >
          Kembali ke Kasir POS
        </Link>
      </div>

      <Suspense fallback={<TableSkeleton rows={6} />}>
        <SessionLoader />
      </Suspense>
    </div>
  );
}
