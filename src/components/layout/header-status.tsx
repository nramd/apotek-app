import {
  AlertTriangle,
  Clock,
  PanelLeft,
  Pill,
  ShoppingCart,
  Warehouse,
} from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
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
    <div className="flex h-full items-center justify-between gap-3 px-4 text-xs text-chrome-ink">
      <div className="flex min-w-0 items-center gap-4">
        <PanelLeft
          className="hidden h-4 w-4 shrink-0 text-chrome-muted lg:block"
          aria-hidden="true"
        />

        <Link
          href="/kasir/sesi"
          className="min-w-0 shrink-0 rounded-md px-1.5 py-0.5 leading-tight transition-colors hover:bg-chrome-deep/60"
        >
          <p className="whitespace-nowrap text-[10px] font-medium text-chrome-muted">
            Kode Sesi
          </p>
          <p className="whitespace-nowrap font-mono text-xs font-bold tracking-tight tabular-nums text-chrome-ink">
            {ctx.cashierSession ? ctx.cashierSession.code : "TIDAK AKTIF"}
          </p>
        </Link>

        <div className="hidden min-w-0 max-w-[220px] leading-tight sm:block lg:hidden 2xl:block">
          <p className="text-[10px] font-medium text-chrome-muted">Apotek</p>
          <p className="truncate text-xs font-semibold text-chrome-ink">
            {ctx.apotek.code} · {ctx.apotek.name}
          </p>
        </div>

        <div className="hidden shrink-0 items-center gap-1.5 leading-tight md:flex">
          <Warehouse className="h-3.5 w-3.5 text-chrome-muted" aria-hidden="true" />
          <div>
            <p className="text-[10px] font-medium text-chrome-muted">Gudang</p>
            <p className="whitespace-nowrap text-xs font-semibold text-chrome-ink">
              {ctx.warehouse.name}
            </p>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {ctx.isReadOnly && (
          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-rose-100 px-2.5 py-1 text-[11px] font-bold text-rose-800 ring-1 ring-rose-300">
            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            Mode Read-Only
          </span>
        )}

        <Link
          href="/kasir"
          className="hidden items-center gap-1.5 whitespace-nowrap rounded-lg border border-chrome-border bg-[#fafbfa]/90 px-2.5 py-1.5 text-xs font-semibold text-chrome-ink transition-colors hover:bg-[#fafbfa] sm:inline-flex"
        >
          <ShoppingCart className="h-3.5 w-3.5 text-[#177a52]" aria-hidden="true" />
          <span>Kasir POS</span>
        </Link>

        <Link
          href="/resep"
          className="hidden items-center gap-1.5 whitespace-nowrap rounded-lg border border-chrome-border bg-[#fafbfa]/90 px-2.5 py-1.5 text-xs font-semibold text-chrome-ink transition-colors hover:bg-[#fafbfa] md:inline-flex"
        >
          <Pill className="h-3.5 w-3.5 text-[#177a52]" aria-hidden="true" />
          <span>Resep</span>
        </Link>

        {ctx.cashierSession ? (
          <Link
            href="/kasir/sesi"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-semibold text-heading ring-1 ring-[#177a52]/25 transition-colors hover:bg-[#fafbfa]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#177a52]" />
            <span className="hidden sm:inline">Buka sejak</span>
            <span className="tabular-nums">
              {formatSessionTime(ctx.cashierSession.openedAt)}
            </span>
          </Link>
        ) : (
          <Link
            href="/kasir/sesi"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-rose-100 px-2.5 py-1 text-[11px] font-semibold text-rose-800 ring-1 ring-rose-300 transition-colors hover:bg-rose-200/70"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
            <span>Sesi Ditutup</span>
          </Link>
        )}

        <div className="hidden items-center gap-1 whitespace-nowrap text-[11px] text-chrome-muted 2xl:flex">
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
    <div className="flex h-full items-center justify-between px-4">
      <div className="h-4 w-64 animate-pulse rounded bg-chrome-deep" />
      <div className="h-6 w-40 animate-pulse rounded-full bg-chrome-deep" />
    </div>
  );
}
