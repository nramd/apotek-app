import { History, Pill } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { KasirPos } from "@/components/selling/kasir-pos";
import { getPageApotekContext } from "@/lib/apotek-context";
import { getKasirPosLookups } from "@/server/selling/queries";

function KasirPosSkeleton() {
  return (
    <div className="grid gap-3 rounded-2xl border border-border bg-muted/40 p-3 lg:h-[calc(100dvh-164px)] lg:grid-cols-[minmax(0,1.28fr)_430px]">
      <div className="erp-card flex flex-col gap-3 p-4">
        <div className="h-10 w-full animate-pulse rounded-lg bg-muted" />
        <div className="h-8 w-80 animate-pulse rounded-lg bg-muted" />
        <div className="space-y-2.5 pt-1">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-16 w-full animate-pulse rounded-xl border border-border bg-surface-subtle"
            />
          ))}
        </div>
      </div>
      <div className="erp-card flex flex-col justify-between gap-3 p-4">
        <div className="space-y-2.5">
          <div className="h-10 w-full animate-pulse rounded-lg bg-muted" />
          <div className="h-36 w-full animate-pulse rounded-xl bg-surface-subtle" />
        </div>
        <div className="space-y-2.5">
          <div className="h-24 w-full animate-pulse rounded-xl bg-muted" />
          <div className="h-24 w-full animate-pulse rounded-xl bg-slab/15" />
        </div>
      </div>
    </div>
  );
}

async function KasirPosLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  const lookups = await getKasirPosLookups(ctx);
  return <KasirPos lookups={lookups} />;
}

export default function KasirPage() {
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
            Kasir POS FEFO
          </h1>
          <p className="text-[13px] text-muted-foreground">
            Scan barcode, validasi harga &amp; batch kedaluwarsa terdekat secara atomik.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/resep/baru"
            className="inline-flex h-8.5 items-center gap-1.5 rounded-[10px] border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:bg-surface-subtle"
          >
            <Pill className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Input Resep
          </Link>
          <Link
            href="/penjualan"
            className="inline-flex h-8.5 items-center gap-1.5 rounded-[10px] border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:bg-surface-subtle"
          >
            <History className="h-3.5 w-3.5 text-foreground-secondary" aria-hidden="true" />
            Riwayat Penjualan
          </Link>
        </div>
      </div>

      <Suspense fallback={<KasirPosSkeleton />}>
        <KasirPosLoader />
      </Suspense>
    </div>
  );
}
