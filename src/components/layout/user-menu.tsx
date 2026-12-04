"use client";

import type { ApotekRole } from "@prisma/client";
import { KeyRound, LogOut, UserCircle2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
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

  const roleTone =
    user.role === "OWNER"
      ? "cobalt"
      : user.role === "APOTEKER"
        ? "sky"
        : "slate";

  return (
    <div className="flex shrink-0 items-center gap-2 border-l border-border pl-2.5">
      {memberships.length > 1 && (
        <select
          aria-label="Pilih cabang apotek"
          disabled={busy}
          value={activeApotekId}
          onChange={(e) => void handleSwitchApotek(e.target.value)}
          className="h-7 max-w-[152px] cursor-pointer rounded-md border border-border-strong bg-surface bg-[right_0.45rem_center] pl-2 pr-7 text-[11px] font-semibold text-foreground"
        >
          {memberships.map((m) => (
            <option key={m.apotekId} value={m.apotekId}>
              {m.apotekCode} · {m.apotekName}
            </option>
          ))}
        </select>
      )}

      <div className="hidden items-center gap-1.5 leading-tight lg:flex">
        <UserCircle2 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <div className="max-w-[120px]">
          <p className="truncate text-[11px] font-bold text-foreground">
            {user.fullName}
          </p>
        </div>
        <Badge tone={roleTone}>{user.role}</Badge>
      </div>

      <Link
        href="/akun/keamanan"
        title="Keamanan & Ubah Password"
        aria-label="Keamanan & Ubah Password"
        className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-border-strong bg-surface px-2 text-[11px] font-semibold text-foreground transition-colors hover:bg-surface-subtle"
      >
        <KeyRound className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        <span className="hidden xl:inline">Password</span>
      </Link>

      <button
        type="button"
        disabled={busy}
        onClick={() => void handleLogout()}
        title="Keluar dari akun"
        className="inline-flex h-7 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-border-strong bg-surface px-2 text-[11px] font-semibold text-foreground transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
      >
        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Keluar</span>
      </button>
    </div>
  );
}
