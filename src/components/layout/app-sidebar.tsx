"use client";

import {
  BarChart3,
  ChevronDown,
  ChevronRight,
  Database,
  FileSpreadsheet,
  Home,
  Menu,
  Pill,
  Search,
  ShoppingCart,
  Store,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

type SubNavItem = {
  label: string;
  href: string;
  badge?: string;
};

type NavGroup = {
  id: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  href?: string;
  matchPrefixes: string[];
  items?: SubNavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    id: "beranda",
    title: "Dashboard",
    icon: Home,
    href: "/",
    matchPrefixes: ["/"],
  },
  {
    id: "penjualan",
    title: "Penjualan",
    icon: ShoppingCart,
    matchPrefixes: ["/kasir", "/penjualan"],
    items: [
      { label: "Kasir POS FEFO", href: "/kasir", badge: "F2" },
      { label: "Riwayat Penjualan", href: "/penjualan" },
    ],
  },
  {
    id: "resep",
    title: "Pelayanan Apotek",
    icon: Pill,
    matchPrefixes: ["/resep"],
    items: [
      { label: "Antrean Resep", href: "/resep" },
      { label: "Buat Resep Baru", href: "/resep/baru" },
      { label: "Template Racikan", href: "/resep/racikan" },
    ],
  },
  {
    id: "pembelian",
    title: "Pembelian",
    icon: FileSpreadsheet,
    matchPrefixes: ["/pembelian"],
    items: [
      { label: "Daftar Faktur Beli", href: "/pembelian" },
      { label: "Terima Faktur Baru", href: "/pembelian/baru" },
    ],
  },
  {
    id: "master",
    title: "Master Data",
    icon: Database,
    matchPrefixes: ["/master"],
    items: [
      { label: "Master Produk", href: "/master/produk" },
      { label: "Tambah Produk", href: "/master/produk/baru" },
      { label: "Supplier / PBF", href: "/master/kontak?tab=supplier" },
      { label: "Pasien (EMR)", href: "/master/kontak?tab=pasien" },
      { label: "Dokter (SIP)", href: "/master/kontak?tab=dokter" },
    ],
  },
  {
    id: "laporan",
    title: "Laporan & SIPNAP",
    icon: BarChart3,
    matchPrefixes: ["/laporan"],
    items: [
      { label: "Omzet & Laba Kotor", href: "/laporan?tab=laba-rugi" },
      { label: "Stok Minimum & ED", href: "/laporan?tab=stok-ed" },
      { label: "Pelaporan SIPNAP", href: "/laporan?tab=sipnap" },
    ],
  },
];

function isPathMatchingPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((prefix) =>
    prefix === "/"
      ? pathname === "/"
      : pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function isSubItemActive(
  href: string,
  pathname: string,
  currentTab: string | null,
): boolean {
  const [hrefPath, hrefQuery] = href.split("?");
  if (hrefQuery) {
    const params = new URLSearchParams(hrefQuery);
    const targetTab = params.get("tab");
    if (pathname !== hrefPath) return false;
    if (targetTab === "supplier" && !currentTab) return true;
    if (targetTab === "laba-rugi" && !currentTab) return true;
    return currentTab === targetTab;
  }

  if (hrefPath === "/") return pathname === "/";
  if (hrefPath === "/master/produk") {
    return (
      pathname === "/master/produk" ||
      (pathname.startsWith("/master/produk/") &&
        pathname !== "/master/produk/baru")
    );
  }
  if (hrefPath === "/resep") {
    return (
      pathname === "/resep" ||
      (pathname.startsWith("/resep/") &&
        pathname !== "/resep/baru" &&
        pathname !== "/resep/racikan")
    );
  }
  if (hrefPath === "/pembelian") {
    return (
      pathname === "/pembelian" ||
      (pathname.startsWith("/pembelian/") && pathname !== "/pembelian/baru")
    );
  }
  return pathname === hrefPath || pathname.startsWith(`${hrefPath}/`);
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get("tab");
  const [menuQuery, setMenuQuery] = useState("");
  const [toggledGroupId, setToggledGroupId] = useState<string | null>(null);

  const activeGroupId = useMemo(() => {
    const found = NAV_GROUPS.find((g) =>
      isPathMatchingPrefix(pathname, g.matchPrefixes),
    );
    return found?.id ?? "beranda";
  }, [pathname]);

  const expandedGroupId = toggledGroupId ?? activeGroupId;

  const filteredGroups = useMemo(() => {
    const q = menuQuery.trim().toLowerCase();
    if (!q) return NAV_GROUPS;
    return NAV_GROUPS.map((group) => {
      const titleMatch = group.title.toLowerCase().includes(q);
      if (!group.items) {
        return titleMatch ? group : null;
      }
      const matchedItems = group.items.filter((it) =>
        it.label.toLowerCase().includes(q),
      );
      if (titleMatch) return group;
      if (matchedItems.length > 0) return { ...group, items: matchedItems };
      return null;
    }).filter((g): g is NavGroup => g !== null);
  }, [menuQuery]);

  return (
    <div className="flex h-full flex-col bg-chrome text-white">
      {/* Brand header */}
      <div className="px-3.5 pt-3.5 pb-3">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 rounded-lg px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25">
            <Store className="h-4 w-4 text-emerald-200" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold leading-tight text-white">
              Apotek Utama
            </p>
            <p className="truncate font-mono text-[11px] text-blue-100/85">
              ID APT-001 · FEFO POS
            </p>
          </div>
        </Link>

        {/* Quick menu search */}
        <div className="relative mt-3">
          <Search
            className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={menuQuery}
            onChange={(e) => setMenuQuery(e.target.value)}
            placeholder="Cari fitur disini..."
            aria-label="Cari fitur menu"
            className="h-8.5 w-full rounded-full border-2 border-amber-400/90 bg-white pl-8 pr-3 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-amber-300 focus:outline-none"
          />
        </div>
      </div>

      {/* Navigation groups */}
      <nav className="chrome-scroll flex-1 space-y-1.5 overflow-y-auto px-2.5 pb-4">
        {filteredGroups.map((group) => {
          const Icon = group.icon;
          const hasChildren = Boolean(group.items && group.items.length > 0);
          const isGroupMatched = isPathMatchingPrefix(
            pathname,
            group.matchPrefixes,
          );
          const isExpanded = Boolean(menuQuery.trim()) || expandedGroupId === group.id;

          if (!hasChildren && group.href) {
            const active = isGroupMatched;
            return (
              <Link
                key={group.id}
                href={group.href}
                onClick={onNavigate}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${
                  active
                    ? "bg-white text-heading shadow-sm"
                    : "text-white/95 hover:bg-white/12"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-primary" : "text-blue-100"
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{group.title}</span>
              </Link>
            );
          }

          if (isExpanded) {
            return (
              <div
                key={group.id}
                className="rounded-xl bg-white p-2 text-slate-800 shadow-[0_4px_14px_rgba(12,35,90,0.16)]"
              >
                <button
                  type="button"
                  onClick={() =>
                    setToggledGroupId(
                      expandedGroupId === group.id ? "__none__" : group.id,
                    )
                  }
                  className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs font-bold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className="h-4 w-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span>{group.title}</span>
                  </span>
                  <ChevronDown
                    className="h-3.5 w-3.5 text-slate-400"
                    aria-hidden="true"
                  />
                </button>

                <ul className="mt-1 space-y-0.5 pl-2">
                  {group.items?.map((item) => {
                    const active = isSubItemActive(
                      item.href,
                      pathname,
                      currentTab,
                    );
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={onNavigate}
                          className={`flex items-center justify-between rounded-lg px-3 py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                            active
                              ? "bg-primary-soft font-semibold text-primary"
                              : "font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          }`}
                        >
                          <span className="truncate">{item.label}</span>
                          {item.badge && (
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                                active
                                  ? "bg-primary text-white"
                                  : "bg-slate-100 text-slate-500"
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          }

          return (
            <button
              key={group.id}
              type="button"
              onClick={() => setToggledGroupId(group.id)}
              className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-white/95 transition-colors hover:bg-white/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
            >
              <span className="flex items-center gap-2.5">
                <Icon
                  className="h-4 w-4 shrink-0 text-blue-100"
                  aria-hidden="true"
                />
                <span className="truncate">{group.title}</span>
              </span>
              <ChevronRight
                className="h-3.5 w-3.5 text-blue-200/80"
                aria-hidden="true"
              />
            </button>
          );
        })}

        {filteredGroups.length === 0 && (
          <p className="px-3 py-4 text-center text-xs text-blue-100/80">
            Menu tidak ditemukan.
          </p>
        )}
      </nav>
    </div>
  );
}

export function AppSidebar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      <div className="fixed bottom-4 right-4 z-40 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Buka navigasi"
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-chrome text-white shadow-lg ring-2 ring-white/30"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Tutup navigasi"
              className="absolute right-2.5 top-3 rounded-md p-1 text-blue-100 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <aside className="hidden w-[248px] shrink-0 border-r border-chrome-deep/40 lg:block">
        <div className="sticky top-0 h-dvh">
          <SidebarContent />
        </div>
      </aside>
    </>
  );
}
