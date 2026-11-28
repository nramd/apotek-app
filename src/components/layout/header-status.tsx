import {
  Clock,
  PanelLeft,
  Pill,
  ShoppingCart,
  Warehouse,
} from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";

function formatSessionTime(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

export async function HeaderStatus() {
  await connection();
  const ctx = await getApotekContext();

  return (
    <div className="flex h-full items-center justify-between gap-3 px-4 text-xs text-white">
      <div className="flex min-w-0 items-center gap-5">
        <PanelLeft
          className="hidden h-4 w-4 shrink-0 text-blue-100/90 lg:block"
          aria-hidden="true"
        />

        <div className="min-w-0 leading-tight">
          <p className="text-[10px] font-medium text-blue-100/80">Kode Sesi</p>
          <p className="font-mono text-xs font-bold tracking-tight text-white">
            {ctx.cashierSession ? ctx.cashierSession.code : "TIDAK AKTIF"}
          </p>
        </div>

        <div className="hidden min-w-0 leading-tight sm:block">
          <p className="text-[10px] font-medium text-blue-100/80">Apotek</p>
          <p className="truncate text-xs font-semibold text-white">
            {ctx.apotek.code} · {ctx.apotek.name}
          </p>
        </div>

        <div className="hidden min-w-0 items-center gap-1.5 leading-tight md:flex">
          <Warehouse className="h-3.5 w-3.5 text-blue-100/85" aria-hidden="true" />
          <div>
            <p className="text-[10px] font-medium text-blue-100/80">Gudang</p>
            <p className="text-xs font-semibold text-white">
              {ctx.warehouse.name}
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <Link
          href="/kasir"
          className="hidden items-center gap-1.5 rounded-lg bg-white/12 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20 sm:inline-flex"
        >
          <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Kasir POS</span>
        </Link>

        <Link
          href="/resep"
          className="hidden items-center gap-1.5 rounded-lg bg-white/12 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20 md:inline-flex"
        >
          <Pill className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Resep</span>
        </Link>

        {ctx.cashierSession ? (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 ring-1 ring-emerald-300/35">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
            <span className="hidden sm:inline">Buka sejak</span>
            <span className="tabular-nums">
              {formatSessionTime(ctx.cashierSession.openedAt)}
            </span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/25 px-2.5 py-1 text-[11px] font-semibold text-rose-100 ring-1 ring-rose-300/40">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-300" />
            <span>Sesi Ditutup</span>
          </div>
        )}

        <div className="hidden items-center gap-1 text-[11px] text-blue-100/85 xl:flex">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="tabular-nums">WIB ({ctx.apotek.timezone})</span>
        </div>
      </div>
    </div>
  );
}

export function HeaderStatusSkeleton() {
  return (
    <div className="flex h-full items-center justify-between px-4">
      <div className="h-4 w-64 animate-pulse rounded bg-white/20" />
      <div className="h-6 w-40 animate-pulse rounded-full bg-white/20" />
    </div>
  );
}
