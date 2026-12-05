import {
  AlertTriangle,
  Clock,
  Pill,
  ShoppingCart,
  Store,
  Warehouse,
} from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { MobileNavTrigger } from "@/components/layout/mobile-nav-trigger";
import { UserMenu } from "@/components/layout/user-menu";
import { getPageApotekContext } from "@/lib/apotek-context";

function formatSessionTime(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

export async function HeaderStatus() {
  await connection();
  const ctx = await getPageApotekContext();

  return (
    <div className="flex h-full items-center justify-between gap-2 px-3 text-xs text-topbar-ink sm:gap-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <MobileNavTrigger />

        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 rounded-[10px] py-1 pr-1.5 transition-opacity hover:opacity-90"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-white text-[#1b1438] shadow-xs">
            <Store className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="hidden min-w-0 leading-tight sm:block">
            <p className="truncate text-[13px] font-bold text-topbar-ink">
              {ctx.apotek.name}
            </p>
            <p className="truncate font-mono text-[10px] text-topbar-muted">
              {ctx.apotek.code} · FEFO POS
            </p>
          </div>
        </Link>

        <div className="hidden h-4 w-px bg-white/15 md:block" aria-hidden="true" />

        <Link
          href="/kasir/sesi"
          className="hidden min-w-0 shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-3 py-1 leading-tight transition-colors hover:bg-white/[0.15] sm:inline-flex"
        >
          <span className="text-[11px] text-topbar-muted">Sesi</span>
          <span className="whitespace-nowrap font-mono text-[11px] font-bold tracking-tight tabular-nums text-topbar-ink">
            {ctx.cashierSession ? ctx.cashierSession.code : "TIDAK AKTIF"}
          </span>
        </Link>

        <div className="hidden shrink-0 items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-2.5 py-1 leading-tight xl:inline-flex">
          <Warehouse className="h-3.5 w-3.5 text-topbar-muted" aria-hidden="true" />
          <span className="whitespace-nowrap text-[11px] font-medium text-topbar-ink">
            {ctx.warehouse.name}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {ctx.isReadOnly && (
          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-rose-400/40 bg-rose-500/20 px-2.5 py-1 text-[11px] font-bold text-rose-100">
            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            Mode Read-Only
          </span>
        )}

        <Link
          href="/kasir"
          className="hidden items-center gap-1.5 whitespace-nowrap rounded-[9px] bg-primary px-3 py-1.5 text-xs font-semibold text-white shadow-[0_1px_4px_rgba(103,61,230,0.4)] transition-colors hover:bg-primary-hover md:inline-flex"
        >
          <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Kasir POS</span>
        </Link>

        <Link
          href="/resep"
          className="hidden items-center gap-1.5 whitespace-nowrap rounded-[9px] border border-white/15 bg-white/[0.08] px-2.5 py-1.5 text-xs font-semibold text-topbar-ink transition-colors hover:bg-white/[0.15] lg:inline-flex"
        >
          <Pill className="h-3.5 w-3.5 text-[#c4b5fd]" aria-hidden="true" />
          <span>Resep</span>
        </Link>

        {ctx.cashierSession ? (
          <Link
            href="/kasir/sesi"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span className="hidden sm:inline">Buka sejak</span>
            <span className="tabular-nums">
              {formatSessionTime(ctx.cashierSession.openedAt)}
            </span>
          </Link>
        ) : (
          <Link
            href="/kasir/sesi"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-rose-400/35 bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-100 transition-colors hover:bg-rose-500/30"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
            <span>Sesi Ditutup</span>
          </Link>
        )}

        <div className="hidden items-center gap-1 whitespace-nowrap text-[11px] text-topbar-muted 2xl:flex">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="tabular-nums">WIB ({ctx.apotek.timezone})</span>
        </div>

        <UserMenu
          user={ctx.user}
          activeApotekId={ctx.apotek.id}
          memberships={ctx.memberships}
        />
      </div>
    </div>
  );
}

export function HeaderStatusSkeleton() {
  return (
    <div className="flex h-full items-center justify-between px-3 sm:px-5">
      <div className="flex items-center gap-2.5">
        <div className="h-8.5 w-8.5 animate-pulse rounded-[9px] bg-white/15 lg:hidden" />
        <div className="h-4 w-44 animate-pulse rounded bg-white/15 sm:w-64" />
      </div>
      <div className="h-6 w-32 animate-pulse rounded-full bg-white/15 sm:w-40" />
    </div>
  );
}
