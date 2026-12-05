"use client";

import type { ApotekRole } from "@prisma/client";
import {
  BarChart3,
  Boxes,
  ChevronDown,
  ChevronUp,
  Database,
  FileSpreadsheet,
  Home,
  PanelLeftClose,
  PanelLeftOpen,
  Pill,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Store,
  Tag,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { MOBILE_SIDEBAR_TOGGLE_EVENT } from "@/components/layout/mobile-nav-trigger";
import { canAccessNavGroup } from "@/lib/auth/permissions";

type SubNavItem = {
  label: string;
  href: string;
  badge?: string;
};

type NavSection = "core" | "master" | "finance" | "system";

type NavGroup = {
  id: string;
  section: NavSection;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  href?: string;
  primaryHref: string;
  matchPrefixes: string[];
  items?: SubNavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    id: "beranda",
    section: "core",
    title: "Dashboard",
    icon: Home,
    primaryHref: "/",
    matchPrefixes: ["/", "/dashboard"],
    items: [
      { label: "Dashboard Umum", href: "/" },
      { label: "Dashboard Penjualan", href: "/dashboard/penjualan" },
      { label: "Dashboard Pembelian", href: "/dashboard/pembelian" },
      { label: "Dashboard Persediaan", href: "/dashboard/persediaan" },
    ],
  },
  {
    id: "penjualan",
    section: "core",
    title: "Penjualan",
    icon: ShoppingCart,
    primaryHref: "/kasir",
    matchPrefixes: ["/kasir", "/penjualan"],
    items: [
      { label: "Kasir POS FEFO", href: "/kasir" },
      { label: "Sesi / Shift Kasir", href: "/kasir/sesi" },
      { label: "Riwayat Penjualan", href: "/penjualan" },
      { label: "Faktur Penjualan B2B", href: "/penjualan/faktur/baru" },
      { label: "Retur Penjualan", href: "/penjualan/retur" },
      { label: "Penjualan Tertolak", href: "/penjualan/tertolak" },
    ],
  },
  {
    id: "resep",
    section: "core",
    title: "Pelayanan Apotek",
    icon: Pill,
    primaryHref: "/resep",
    matchPrefixes: ["/resep"],
    items: [
      { label: "Antrean Resep", href: "/resep" },
      { label: "Penerimaan & Iter Resep", href: "/resep/penerimaan" },
      { label: "Buat Resep Baru", href: "/resep/baru" },
      { label: "Template Racikan", href: "/resep/racikan" },
    ],
  },
  {
    id: "persediaan",
    section: "core",
    title: "Persediaan",
    icon: Boxes,
    primaryHref: "/persediaan/kadaluarsa",
    matchPrefixes: ["/persediaan", "/master/produk/barcode"],
    items: [
      { label: "Stok Kadaluarsa", href: "/persediaan/kadaluarsa" },
      { label: "Stok Opname", href: "/persediaan/opname" },
      { label: "Penyesuaian Stok", href: "/persediaan/penyesuaian" },
      { label: "Perpindahan Stok", href: "/persediaan/mutasi" },
      { label: "Cetak Barcode", href: "/master/produk/barcode" },
    ],
  },
  {
    id: "pembelian",
    section: "core",
    title: "Pembelian",
    icon: FileSpreadsheet,
    primaryHref: "/pembelian",
    matchPrefixes: ["/pembelian"],
    items: [
      { label: "Daftar Faktur Beli", href: "/pembelian" },
      { label: "Pesanan Pembelian (PO/SP)", href: "/pembelian/pesanan" },
      { label: "Terima Faktur Baru", href: "/pembelian/baru" },
      { label: "Retur Pembelian", href: "/pembelian/retur" },
    ],
  },
  {
    id: "master",
    section: "master",
    title: "Master Data",
    icon: Database,
    primaryHref: "/master/produk",
    matchPrefixes: ["/master"],
    items: [
      { label: "Master Produk", href: "/master/produk" },
      { label: "Tambah Produk", href: "/master/produk/baru" },
      { label: "Master Kontak", href: "/master/kontak" },
      { label: "Master Kategori", href: "/master/kategori" },
      { label: "Master Satuan", href: "/master/satuan" },
      { label: "Master Rak", href: "/master/rak" },
      { label: "Master Gudang", href: "/master/gudang" },
      { label: "Kategori Pelanggan", href: "/master/kategori-pelanggan" },
      { label: "Master Pajak", href: "/master/pajak" },
    ],
  },
  {
    id: "promo",
    section: "master",
    title: "Program Promo",
    icon: Tag,
    primaryHref: "/promo/diskon",
    matchPrefixes: ["/promo"],
    items: [
      { label: "Paket & Bundling", href: "/promo/paket" },
      { label: "Diskon Produk", href: "/promo/diskon" },
      { label: "Voucher Diskon", href: "/promo/voucher" },
    ],
  },
  {
    id: "keuangan",
    section: "finance",
    title: "Keuangan",
    icon: Wallet,
    primaryHref: "/keuangan/akun-kas",
    matchPrefixes: ["/keuangan"],
    items: [
      { label: "Akun Kas & Transfer", href: "/keuangan/akun-kas" },
      { label: "Buku Kas & Beban", href: "/keuangan/buku-kas" },
      { label: "Utang Usaha (PBF)", href: "/keuangan/utang" },
      { label: "Piutang Usaha", href: "/keuangan/piutang" },
    ],
  },
  {
    id: "laporan",
    section: "finance",
    title: "Laporan & SIPNAP",
    icon: BarChart3,
    primaryHref: "/laporan?tab=laba-rugi",
    matchPrefixes: ["/laporan"],
    items: [
      { label: "Laba-Rugi Keuangan", href: "/laporan?tab=laba-rugi" },
      { label: "Laporan Penjualan", href: "/laporan?tab=penjualan" },
      { label: "Laporan Pembelian", href: "/laporan?tab=pembelian" },
      { label: "Kartu Stok", href: "/laporan?tab=kartu-stok" },
      { label: "Stok Minimum & ED", href: "/laporan?tab=stok-ed" },
      { label: "Pelaporan SIPNAP", href: "/laporan?tab=sipnap" },
    ],
  },
  {
    id: "analisis",
    section: "finance",
    title: "Analisis Bisnis",
    icon: TrendingUp,
    primaryHref: "/analisis/pareto",
    matchPrefixes: ["/analisis"],
    items: [
      { label: "Analisis Pareto A-B-C", href: "/analisis/pareto" },
      { label: "Defecta & Auto-PO", href: "/analisis/defecta" },
      { label: "Analisis Harga & Margin", href: "/analisis/harga" },
    ],
  },
  {
    id: "pengaturan",
    section: "system",
    title: "Pengaturan",
    icon: Settings,
    primaryHref: "/pengaturan/profil",
    matchPrefixes: ["/pengaturan"],
    items: [
      { label: "Profil & Legalitas", href: "/pengaturan/profil" },
      { label: "Konfigurasi Sistem", href: "/pengaturan/konfigurasi" },
      { label: "Metode Pembayaran", href: "/pengaturan/metode-pembayaran" },
      { label: "Pengguna & Role", href: "/pengaturan/pengguna" },
      { label: "Audit Log Aktivitas", href: "/pengaturan/audit-log" },
    ],
  },
  {
    id: "admin",
    section: "system",
    title: "Platform SaaS",
    icon: ShieldCheck,
    primaryHref: "/admin/tenants",
    matchPrefixes: ["/admin"],
    items: [{ label: "Panel SaaS (Tenant)", href: "/admin/tenants" }],
  },
];

const SECTION_LABELS: Record<Exclude<NavSection, "core">, string> = {
  master: "Katalog & Promo",
  finance: "Keuangan & Analitik",
  system: "Sistem & Pengaturan",
};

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
  if (hrefPath === "/kasir") return pathname === "/kasir";
  if (hrefPath === "/master/produk") {
    return (
      pathname === "/master/produk" ||
      (pathname.startsWith("/master/produk/") &&
        pathname !== "/master/produk/baru" &&
        pathname !== "/master/produk/barcode")
    );
  }
  if (hrefPath === "/resep") {
    return (
      pathname === "/resep" ||
      (pathname.startsWith("/resep/") &&
        pathname !== "/resep/baru" &&
        pathname !== "/resep/racikan" &&
        !pathname.startsWith("/resep/penerimaan"))
    );
  }
  if (hrefPath === "/pembelian") {
    return (
      pathname === "/pembelian" ||
      (pathname.startsWith("/pembelian/") &&
        pathname !== "/pembelian/baru" &&
        !pathname.startsWith("/pembelian/pesanan") &&
        !pathname.startsWith("/pembelian/retur"))
    );
  }
  if (hrefPath === "/penjualan") {
    return (
      pathname === "/penjualan" ||
      (pathname.startsWith("/penjualan/") &&
        !pathname.startsWith("/penjualan/faktur") &&
        !pathname.startsWith("/penjualan/retur") &&
        !pathname.startsWith("/penjualan/tertolak"))
    );
  }
  return pathname === hrefPath || pathname.startsWith(`${hrefPath}/`);
}

export type SidebarUserProps = {
  role?: ApotekRole;
  isPlatformAdmin?: boolean;
  apotekCode?: string;
  apotekName?: string;
};

const SIDEBAR_PIN_KEY = "apotek_sidebar_pinned";
const SIDEBAR_PIN_EVENT = "apotek-sidebar-pin-change";

function subscribeSidebarPin(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(SIDEBAR_PIN_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(SIDEBAR_PIN_EVENT, onChange);
  };
}

function getSidebarPinSnapshot(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_PIN_KEY) === "1";
  } catch {
    return false;
  }
}

function getSidebarPinServerSnapshot(): boolean {
  return false;
}

function SidebarContent({
  expanded,
  pinned,
  onTogglePin,
  onNavigate,
  onCloseMobile,
  isMobile = false,
  role = "OWNER",
  isPlatformAdmin = false,
  apotekCode = "APT-001",
  apotekName = "Apotek Utama",
}: SidebarUserProps & {
  expanded: boolean;
  pinned?: boolean;
  onTogglePin?: () => void;
  onNavigate?: () => void;
  onCloseMobile?: () => void;
  isMobile?: boolean;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get("tab");
  const [menuQuery, setMenuQuery] = useState("");
  const [toggledGroupId, setToggledGroupId] = useState<string | null>(null);
  const [collapsedSections, setCollapsedSections] = useState<
    Record<string, boolean>
  >({});

  const visibleGroups = useMemo(
    () =>
      NAV_GROUPS.filter((g) =>
        canAccessNavGroup(g.id, role, isPlatformAdmin),
      ),
    [role, isPlatformAdmin],
  );

  const activeGroupId = useMemo(() => {
    const found = visibleGroups.find((g) =>
      isPathMatchingPrefix(pathname, g.matchPrefixes),
    );
    return found?.id ?? "beranda";
  }, [pathname, visibleGroups]);

  const expandedGroupId = toggledGroupId ?? activeGroupId;

  const filteredGroups = useMemo(() => {
    const q = menuQuery.trim().toLowerCase();
    if (!q) return visibleGroups;
    return visibleGroups
      .map((group) => {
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
      })
      .filter((g): g is NavGroup => g !== null);
  }, [menuQuery, visibleGroups]);

  const sectionOrder: NavSection[] = ["core", "master", "finance", "system"];

  function renderGroupItem(group: NavGroup) {
    const Icon = group.icon;
    const isGroupMatched = isPathMatchingPrefix(pathname, group.matchPrefixes);
    const isGroupExpanded =
      Boolean(menuQuery.trim()) || expandedGroupId === group.id;

    if (!expanded) {
      return (
        <Link
          key={group.id}
          href={group.primaryHref}
          onClick={onNavigate}
          title={group.title}
          aria-label={group.title}
          className={`mx-auto flex h-10 w-10 items-center justify-center rounded-[11px] transition-all duration-150 ${
            isGroupMatched
              ? "bg-white text-heading shadow-[0_1px_3px_rgba(16,18,35,0.08)] ring-1 ring-rail-border"
              : "text-rail-muted hover:bg-rail-hover hover:text-rail-ink"
          }`}
        >
          <Icon
            className={`h-[18px] w-[18px] ${
              isGroupMatched ? "text-primary" : ""
            }`}
            aria-hidden="true"
          />
        </Link>
      );
    }

    if (isGroupExpanded && group.items && group.items.length > 0) {
      return (
        <div key={group.id} className="space-y-1">
          <button
            type="button"
            onClick={() =>
              setToggledGroupId(
                expandedGroupId === group.id ? "__none__" : group.id,
              )
            }
            className={`flex w-full cursor-pointer items-center justify-between rounded-[11px] px-3 py-2 text-left text-[13px] transition-all ${
              isGroupMatched
                ? "bg-white font-semibold text-heading shadow-[0_1px_2px_rgba(16,18,35,0.05)] ring-1 ring-rail-border/80"
                : "font-semibold text-rail-ink hover:bg-rail-hover"
            }`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isGroupMatched ? "text-primary" : "text-rail-muted"
                }`}
                aria-hidden="true"
              />
              <span className="truncate">{group.title}</span>
            </span>
            <ChevronUp
              className="h-3.5 w-3.5 shrink-0 text-rail-muted"
              aria-hidden="true"
            />
          </button>

          <ul className="space-y-0.5 pl-4">
            {group.items.map((item) => {
              const active = isSubItemActive(item.href, pathname, currentTab);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    className={`flex items-center justify-between rounded-[9px] py-1.5 pl-5 pr-2.5 text-[12.5px] transition-colors ${
                      active
                        ? "bg-primary-soft/80 font-semibold text-primary"
                        : "font-medium text-rail-muted hover:bg-rail-hover hover:text-rail-ink"
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    {item.badge && (
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                          active
                            ? "bg-primary text-white"
                            : "bg-white text-rail-muted"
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
        className={`flex w-full cursor-pointer items-center justify-between rounded-[11px] px-3 py-2 text-left text-[13px] transition-colors ${
          isGroupMatched
            ? "bg-white font-semibold text-heading shadow-[0_1px_2px_rgba(16,18,35,0.05)] ring-1 ring-rail-border/80"
            : "font-medium text-rail-ink hover:bg-rail-hover"
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon
            className={`h-4 w-4 shrink-0 ${
              isGroupMatched ? "text-primary" : "text-rail-muted"
            }`}
            aria-hidden="true"
          />
          <span className="truncate">{group.title}</span>
        </span>
        <ChevronDown
          className="h-3.5 w-3.5 shrink-0 text-rail-muted"
          aria-hidden="true"
        />
      </button>
    );
  }

  return (
    <div className="flex h-full flex-col bg-rail text-rail-ink">
      {/* Header Apotek & Pin Toggle / Search saat expanded */}
      {expanded && (
        <div className="shrink-0 border-b border-rail-border px-3 pb-3 pt-3.5">
          <div className="flex items-center justify-between gap-2 px-1">
            <Link
              href="/"
              onClick={onNavigate}
              className="flex min-w-0 items-center gap-2.5"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-primary text-white shadow-xs">
                <Store className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-heading">
                  {apotekName}
                </p>
                <p className="truncate font-mono text-[10px] text-rail-muted">
                  {apotekCode}
                </p>
              </div>
            </Link>

            {isMobile && onCloseMobile ? (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Tutup navigasi"
                title="Tutup navigasi"
                className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-rail-border bg-white text-rail-muted transition-colors hover:text-heading"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              !isMobile &&
              onTogglePin && (
                <button
                  type="button"
                  onClick={onTogglePin}
                  title={pinned ? "Lepas kunci sidebar" : "Kunci sidebar tetap terbuka"}
                  aria-label={pinned ? "Lepas kunci sidebar" : "Kunci sidebar tetap terbuka"}
                  aria-pressed={pinned}
                  className={`inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                    pinned
                      ? "border-primary-border bg-primary-soft text-primary"
                      : "border-rail-border bg-white text-rail-muted hover:text-heading"
                  }`}
                >
                  {pinned ? (
                    <PanelLeftClose className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <PanelLeftOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              )
            )}
          </div>

          <div className="relative mt-2.5">
            <Search
              className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-rail-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={menuQuery}
              onChange={(e) => setMenuQuery(e.target.value)}
              placeholder="Cari menu..."
              aria-label="Cari fitur menu"
              className="h-8.5 w-full rounded-[10px] border border-rail-border bg-white pl-8 pr-3 text-xs font-medium text-heading placeholder:text-rail-muted transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
            />
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav
        aria-label="Navigasi utama"
        className={`chrome-scroll flex-1 overflow-y-auto ${
          expanded ? "space-y-4 px-2.5 py-3" : "space-y-1.5 px-2 py-3"
        }`}
      >
        {sectionOrder.map((sec) => {
          const groups = filteredGroups.filter((g) => g.section === sec);
          if (groups.length === 0) return null;

          if (sec === "core") {
            return (
              <div key={sec} className="space-y-1">
                {groups.map((g) => renderGroupItem(g))}
              </div>
            );
          }

          if (!expanded) {
            return (
              <div key={sec} className="space-y-1">
                <div
                  className="mx-auto my-2 h-px w-7 bg-rail-border"
                  aria-hidden="true"
                />
                {groups.map((g) => renderGroupItem(g))}
              </div>
            );
          }

          const isSecCollapsed =
            !menuQuery.trim() && Boolean(collapsedSections[sec]);

          return (
            <div key={sec} className="space-y-1.5">
              <button
                type="button"
                onClick={() =>
                  setCollapsedSections((prev) => ({
                    ...prev,
                    [sec]: !prev[sec],
                  }))
                }
                className="flex w-full cursor-pointer items-center justify-between px-3 py-1 text-[11px] font-semibold text-rail-muted transition-colors hover:text-heading"
              >
                <span>{SECTION_LABELS[sec]}</span>
                {isSecCollapsed ? (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>

              {!isSecCollapsed && (
                <div className="space-y-1">
                  {groups.map((g) => renderGroupItem(g))}
                </div>
              )}
            </div>
          );
        })}

        {filteredGroups.length === 0 && expanded && (
          <p className="px-3 py-4 text-center text-xs text-rail-muted">
            Menu tidak ditemukan.
          </p>
        )}
      </nav>

      {/* Bottom pin/expand trigger when collapsed */}
      {!isMobile && !expanded && onTogglePin && (
        <div className="shrink-0 border-t border-rail-border p-2">
          <button
            type="button"
            onClick={onTogglePin}
            title="Buka & kunci sidebar"
            aria-label="Buka dan kunci sidebar"
            aria-expanded={false}
            className="mx-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] text-rail-muted transition-colors hover:bg-rail-hover hover:text-heading"
          >
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

export function AppSidebar(props: SidebarUserProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pinned = useSyncExternalStore(
    subscribeSidebarPin,
    getSidebarPinSnapshot,
    getSidebarPinServerSnapshot,
  );
  const [hovered, setHovered] = useState(false);
  const enterTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (enterTimer.current) clearTimeout(enterTimer.current);
      if (leaveTimer.current) clearTimeout(leaveTimer.current);
    };
  }, []);

  useEffect(() => {
    function handleMobileToggle() {
      setMobileOpen((prev) => !prev);
    }
    window.addEventListener(MOBILE_SIDEBAR_TOGGLE_EVENT, handleMobileToggle);

    const mediaQuery = window.matchMedia("(min-width: 1024px)");
    function handleBreakpointChange(e: MediaQueryListEvent) {
      if (e.matches) setMobileOpen(false);
    }
    mediaQuery.addEventListener("change", handleBreakpointChange);

    return () => {
      window.removeEventListener(
        MOBILE_SIDEBAR_TOGGLE_EVENT,
        handleMobileToggle,
      );
      mediaQuery.removeEventListener("change", handleBreakpointChange);
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileOpen]);

  function togglePin() {
    const next = !pinned;
    if (!next) setHovered(false);
    try {
      window.localStorage.setItem(SIDEBAR_PIN_KEY, next ? "1" : "0");
      window.dispatchEvent(new Event(SIDEBAR_PIN_EVENT));
    } catch {
      // ignore storage errors
    }
  }

  function handleMouseEnter() {
    if (pinned) return;
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
    enterTimer.current = setTimeout(() => setHovered(true), 70);
  }

  function handleMouseLeave() {
    if (pinned) return;
    if (enterTimer.current) clearTimeout(enterTimer.current);
    leaveTimer.current = setTimeout(() => setHovered(false), 160);
  }

  const isExpanded = pinned || hovered;

  return (
    <>
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi apotek"
          className="fixed inset-0 z-50 flex lg:hidden print:hidden"
        >
          <div
            className="fixed inset-0 bg-[#141122]/55 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-[272px] max-w-[85vw] flex-col border-r border-rail-border bg-rail shadow-2xl">
            <SidebarContent
              {...props}
              expanded
              isMobile
              onCloseMobile={() => setMobileOpen(false)}
              onNavigate={() => setMobileOpen(false)}
            />
          </aside>
        </div>
      )}

      <aside
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`relative z-30 hidden shrink-0 transition-[width] duration-200 ease-out lg:block print:hidden ${
          pinned ? "w-[252px]" : "w-[62px]"
        }`}
      >
        <div className="sticky top-[52px] z-30 h-[calc(100dvh-60px)]">
          <div
            className={`h-full border-r border-rail-border bg-rail transition-[width,box-shadow] duration-200 ease-out sm:rounded-l-[16px] ${
              isExpanded
                ? pinned
                  ? "w-[252px]"
                  : "absolute left-0 top-0 z-30 w-[252px] shadow-[12px_0_32px_-12px_rgba(16,18,35,0.16)]"
                : "w-[62px]"
            }`}
          >
            <SidebarContent
              {...props}
              expanded={isExpanded}
              pinned={pinned}
              onTogglePin={togglePin}
            />
          </div>
        </div>
      </aside>
    </>
  );
}
