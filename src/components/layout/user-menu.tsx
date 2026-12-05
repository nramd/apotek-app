"use client";

import type { ApotekRole } from "@prisma/client";
import { KeyRound, LogOut, UserCircle2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ApotekMembershipSummary } from "@/lib/apotek-context";

export function UserMenu({
  user,
  activeApotekId,
  memberships,
}: {
  user: {
    fullName: string;
    email: string;
    role: ApotekRole;
    isPlatformAdmin: boolean;
  };
  activeApotekId: string;
  memberships: ApotekMembershipSummary[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleSwitchApotek(nextApotekId: string) {
    if (!nextApotekId || nextApotekId === activeApotekId) return;
    setBusy(true);
    try {
      const res = await fetch("/api/auth/switch-apotek", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apotekId: nextApotekId }),
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex shrink-0 items-center gap-2 border-l border-white/15 pl-2.5">
      {memberships.length > 1 && (
        <select
          aria-label="Pilih cabang apotek"
          disabled={busy}
          value={activeApotekId}
          onChange={(e) => void handleSwitchApotek(e.target.value)}
          className="h-7.5 max-w-[116px] cursor-pointer rounded-lg border border-white/25 bg-white/95 bg-[right_0.45rem_center] pl-2.5 pr-7 text-[11px] font-semibold text-heading sm:max-w-[156px]"
        >
          {memberships.map((m) => (
            <option key={m.apotekId} value={m.apotekId}>
              {m.apotekCode} · {m.apotekName}
            </option>
          ))}
        </select>
      )}

      <div className="hidden items-center gap-1.5 leading-tight xl:flex">
        <UserCircle2 className="h-4 w-4 text-topbar-muted" aria-hidden="true" />
        <div className="max-w-[120px]">
          <p className="truncate text-[11px] font-bold text-topbar-ink">
            {user.fullName}
          </p>
        </div>
        <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-[10px] font-bold text-topbar-ink">
          {user.role}
        </span>
      </div>

      <Link
        href="/akun/keamanan"
        title="Keamanan & Ubah Password"
        aria-label="Keamanan & Ubah Password"
        className="hidden h-7.5 items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 bg-white/[0.08] px-2 text-[11px] font-semibold text-topbar-ink transition-colors hover:bg-white/[0.16] sm:inline-flex"
      >
        <KeyRound className="h-3.5 w-3.5 text-[#c4b5fd]" aria-hidden="true" />
        <span className="hidden 2xl:inline">Password</span>
      </Link>

      <button
        type="button"
        disabled={busy}
        onClick={() => void handleLogout()}
        title="Keluar dari akun"
        className="inline-flex h-7.5 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 bg-white/[0.08] px-2 text-[11px] font-semibold text-topbar-ink transition-colors hover:border-rose-400/50 hover:bg-rose-500/25 hover:text-rose-100"
      >
        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Keluar</span>
      </button>
    </div>
  );
}
