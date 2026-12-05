"use client";

import { Menu } from "lucide-react";

export const MOBILE_SIDEBAR_TOGGLE_EVENT = "apotek-mobile-sidebar-toggle";

export function MobileNavTrigger() {
  return (
    <button
      type="button"
      onClick={() =>
        window.dispatchEvent(new Event(MOBILE_SIDEBAR_TOGGLE_EVENT))
      }
      aria-label="Buka menu navigasi"
      title="Buka menu navigasi"
      className="inline-flex h-8.5 w-8.5 shrink-0 cursor-pointer items-center justify-center rounded-[9px] border border-white/15 bg-white/[0.08] text-topbar-ink transition-colors hover:bg-white/[0.16] lg:hidden"
    >
      <Menu className="h-4.5 w-4.5" aria-hidden="true" />
    </button>
  );
}
