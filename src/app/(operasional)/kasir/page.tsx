import { History, Pill } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { KasirPos } from "@/components/selling/kasir-pos";
import { getPageApotekContext } from "@/lib/apotek-context";
import { getKasirPosLookups } from "@/server/selling/queries";

function KasirPosSkeleton() {
  return (
    <div className="grid gap-3 rounded-2xl border border-[#e2e5e3] bg-[#f4f5f4] p-3 lg:h-[calc(100dvh-152px)] lg:grid-cols-[minmax(0,1.28fr)_430px]">
      <div className="flex flex-col gap-3 rounded-xl border border-[#e2e5e3] bg-[#fafbfa] p-4">
        <div className="h-10 w-full animate-pulse rounded-lg bg-[#e8ebe9]" />
        <div className="h-8 w-80 animate-pulse rounded-lg bg-[#e8ebe9]" />
        <div className="space-y-2.5 pt-1">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-16 w-full animate-pulse rounded-xl border border-[#e2e5e3] bg-[#f4f5f4]"
            />
          ))}
        </div>
      </div>
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#e2e5e3] bg-[#fafbfa] p-4">
        <div className="space-y-2.5">
          <div className="h-10 w-full animate-pulse rounded-lg bg-[#e8ebe9]" />
          <div className="h-36 w-full animate-pulse rounded-xl bg-[#f4f5f4]" />
        </div>
        <div className="space-y-2.5">
          <div className="h-24 w-full animate-pulse rounded-xl bg-[#e8ebe9]" />
          <div className="h-24 w-full animate-pulse rounded-xl bg-[#15221c]/15" />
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
          <h1 className="text-lg font-bold tracking-tight text-heading">
            Kasir POS FEFO
          </h1>
          <p className="text-xs text-[#4d5d55]">
            Scan barcode, validasi harga &amp; batch kedaluwarsa terdekat secara atomik.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/resep/baru"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d6dbd8] bg-[#fafbfa] px-3 text-xs font-semibold text-[#1f332a] shadow-2xs transition-colors hover:bg-[#eef1ef]"
          >
            <Pill className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Input Resep
          </Link>
          <Link
            href="/penjualan"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d6dbd8] bg-[#fafbfa] px-3 text-xs font-semibold text-[#1f332a] shadow-2xs transition-colors hover:bg-[#eef1ef]"
          >
            <History className="h-3.5 w-3.5 text-heading" aria-hidden="true" />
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
