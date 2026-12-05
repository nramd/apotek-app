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
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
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

const SIDEBAR_COLLAPSED_KEY = "apotek_sidebar_collapsed";
const SIDEBAR_COLLAPSED_EVENT = "apotek-sidebar-collapsed-change";

function subscribeSidebarCollapsed(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(SIDEBAR_COLLAPSED_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(SIDEBAR_COLLAPSED_EVENT, onChange);
  };
}

function getSidebarCollapsedSnapshot(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
}

function getSidebarCollapsedServerSnapshot(): boolean {
  return false;
}

function SidebarContent({
  expanded,
  onToggleCollapse,
  onNavigate,
  onCloseMobile,
  isMobile = false,
  role = "OWNER",
  isPlatformAdmin = false,
  apotekCode = "APT-001",
  apotekName = "Apotek Utama",
}: SidebarUserProps & {
  expanded: boolean;
  onToggleCollapse?: () => void;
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
          className={`mx-auto flex h-11 w-11 items-center justify-center rounded-[12px] transition-all duration-150 ${
            isGroupMatched
              ? "bg-primary text-white shadow-[0_6px_16px_-4px_rgba(103,61,230,0.75)] ring-1 ring-white/25"
              : "text-[#a9a3ca] hover:bg-white/[0.08] hover:text-white"
          }`}
        >
          <Icon className="h-[19px] w-[19px]" aria-hidden="true" />
        </Link>
      );
    }

    if (isGroupExpanded && group.items && group.items.length > 0) {
      return (
        <div key={group.id} className="space-y-1.5">
          <button
            type="button"
            onClick={() =>
              setToggledGroupId(
                expandedGroupId === group.id ? "__none__" : group.id,
              )
            }
            className={`group flex w-full cursor-pointer items-center justify-between rounded-[12px] px-2.5 py-2 text-left text-[13px] transition-all ${
              isGroupMatched
                ? "bg-white/[0.11] font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] ring-1 ring-white/15"
                : "font-semibold text-[#e3e0f2] hover:bg-white/[0.07] hover:text-white"
            }`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] transition-colors ${
                  isGroupMatched
                    ? "bg-primary text-white shadow-[0_4px_12px_-2px_rgba(103,61,230,0.75)]"
                    : "bg-white/[0.07] text-[#a9a3ca] group-hover:bg-white/[0.12] group-hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="truncate">{group.title}</span>
            </span>
            <ChevronUp
              className="h-3.5 w-3.5 shrink-0 text-[#9b95bd]"
              aria-hidden="true"
            />
          </button>

          <ul className="ml-5 space-y-0.5 border-l border-white/12 pl-3">
            {group.items.map((item) => {
              const active = isSubItemActive(item.href, pathname, currentTab);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    className={`flex items-center justify-between rounded-[9px] px-2.5 py-1.5 text-[12.5px] transition-all ${
                      active
                        ? "bg-primary font-bold text-white shadow-[0_4px_12px_-3px_rgba(103,61,230,0.75)]"
                        : "font-medium text-[#b5b0d1] hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    {item.badge && (
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-white/10 text-[#c9c4e3]"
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
        className={`group flex w-full cursor-pointer items-center justify-between rounded-[12px] px-2.5 py-2 text-left text-[13px] transition-all ${
          isGroupMatched
            ? "bg-white/[0.11] font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] ring-1 ring-white/15"
            : "font-semibold text-[#e3e0f2] hover:bg-white/[0.07] hover:text-white"
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] transition-colors ${
              isGroupMatched
                ? "bg-primary text-white shadow-[0_4px_12px_-2px_rgba(103,61,230,0.75)]"
                : "bg-white/[0.07] text-[#a9a3ca] group-hover:bg-white/[0.12] group-hover:text-white"
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className="truncate">{group.title}</span>
        </span>
        <ChevronDown
          className="h-3.5 w-3.5 shrink-0 text-[#9b95bd]"
          aria-hidden="true"
        />
      </button>
    );
  }

  return (
    <div className="flex h-full flex-col bg-rail bg-gradient-to-b from-[#1e173f] via-[#17122b] to-[#120e22] text-rail-ink">
      {/* Header Apotek & Tombol Kecilkan / Search saat expanded */}
      {expanded && (
        <div className="shrink-0 border-b border-white/[0.09] px-3.5 pb-3.5 pt-4">
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/"
              onClick={onNavigate}
              className="flex min-w-0 items-center gap-2.5"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#7c56f8] to-[#562fd0] text-white shadow-[0_6px_16px_-4px_rgba(103,61,230,0.65)] ring-1 ring-white/20">
                <Store className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-extrabold tracking-[-0.01em] text-white">
                  {apotekName}
                </p>
                <p className="truncate font-mono text-[10.5px] font-semibold text-[#b8b3d1]">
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
                className="inline-flex h-7.5 w-7.5 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/12 bg-white/[0.07] text-[#c8c3e2] transition-colors hover:bg-white/[0.15] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              !isMobile &&
              onToggleCollapse && (
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  title="Kecilkan sidebar"
                  aria-label="Kecilkan sidebar"
                  aria-expanded={true}
                  className="inline-flex h-7.5 w-7.5 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/12 bg-white/[0.07] text-[#c8c3e2] transition-colors hover:bg-white/[0.15] hover:text-white"
                >
                  <PanelLeftClose className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )
            )}
          </div>

          <div className="relative mt-3">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#9b95bd]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={menuQuery}
              onChange={(e) => setMenuQuery(e.target.value)}
              placeholder="Cari menu..."
              aria-label="Cari fitur menu"
              className="h-9 w-full rounded-[10px] border border-white/12 bg-white/[0.07] pl-8.5 pr-3 text-xs font-medium text-white placeholder:text-[#9b95bd] transition-colors focus:border-[#8c6bff] focus:bg-white/[0.12] focus:outline-none focus:ring-2 focus:ring-[#673de6]/35"
            />
          </div>
        </div>
      )}

      {!expanded && !isMobile && onToggleCollapse && (
        <div className="shrink-0 border-b border-white/[0.09] px-2 py-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Perluas sidebar"
            aria-label="Perluas sidebar"
            aria-expanded={false}
            className="mx-auto flex h-10 w-10 cursor-pointer items-center justify-center rounded-[11px] border border-white/15 bg-white/[0.10] text-white shadow-xs transition-colors hover:border-primary hover:bg-primary"
          >
            <PanelLeftOpen className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Navigation */}
      <nav
        aria-label="Navigasi utama"
        className={`chrome-scroll flex-1 overflow-y-auto ${
          expanded ? "space-y-4 px-2.5 py-3.5" : "space-y-1.5 px-2 py-3.5"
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
              <div key={sec} className="space-y-1.5">
                <div
                  className="mx-auto my-2 h-px w-8 bg-white/12"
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
                className="flex w-full cursor-pointer items-center justify-between px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#8f89b5] transition-colors hover:text-white"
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
          <p className="px-3 py-4 text-center text-xs text-[#9b95bd]">
            Menu tidak ditemukan.
          </p>
        )}
      </nav>

      {/* Bottom footer saat expanded */}
      {!isMobile && expanded && onToggleCollapse && (
        <div className="flex shrink-0 items-center justify-between border-t border-white/[0.09] px-3.5 py-2.5 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#c9c4e3]">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]" />
            <span>Akses {role}</span>
          </span>
          <button
            type="button"
            onClick={onToggleCollapse}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 font-semibold text-[#b8b3d1] transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            <PanelLeftClose className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kecilkan</span>
          </button>
        </div>
      )}
    </div>
  );
}

export function AppSidebar(props: SidebarUserProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const collapsed = useSyncExternalStore(
    subscribeSidebarCollapsed,
    getSidebarCollapsedSnapshot,
    getSidebarCollapsedServerSnapshot,
  );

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

  function toggleCollapse() {
    const next = !collapsed;
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
      window.dispatchEvent(new Event(SIDEBAR_COLLAPSED_EVENT));
    } catch {
      // ignore storage errors
    }
  }

  const isExpanded = !collapsed;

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
            className="fixed inset-0 bg-[#100c1e]/65 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-[272px] max-w-[85vw] flex-col border-r border-white/10 bg-rail shadow-2xl">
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
        className={`relative z-20 hidden shrink-0 transition-[width] duration-200 ease-out lg:block print:hidden ${
          isExpanded ? "w-[256px]" : "w-[68px]"
        }`}
      >
        <div className="sticky top-[60px] h-[calc(100dvh-68px)] overflow-hidden rounded-[14px] border border-white/[0.08] bg-rail shadow-[0_14px_34px_-12px_rgba(0,0,0,0.45)]">
          <SidebarContent
            {...props}
            expanded={isExpanded}
            onToggleCollapse={toggleCollapse}
          />
        </div>
      </aside>
    </>
  );
}
