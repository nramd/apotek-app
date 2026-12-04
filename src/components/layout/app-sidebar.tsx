"use client";

import type { ApotekRole } from "@prisma/client";
import {
  BarChart3,
  Boxes,
  ChevronDown,
  ChevronRight,
  Database,
  FileSpreadsheet,
  Home,
  Menu,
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
import { useMemo, useState } from "react";
import { canAccessNavGroup } from "@/lib/auth/permissions";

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
    title: "Penjualan",
    icon: ShoppingCart,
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
    title: "Pelayanan Apotek",
    icon: Pill,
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
    title: "Persediaan",
    icon: Boxes,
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
    title: "Pembelian",
    icon: FileSpreadsheet,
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
    title: "Master Data",
    icon: Database,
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
    title: "Program Promo",
    icon: Tag,
    matchPrefixes: ["/promo"],
    items: [
      { label: "Paket & Bundling", href: "/promo/paket" },
      { label: "Diskon Produk", href: "/promo/diskon" },
      { label: "Voucher Diskon", href: "/promo/voucher" },
    ],
  },
  {
    id: "keuangan",
    title: "Keuangan",
    icon: Wallet,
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
    title: "Laporan & SIPNAP",
    icon: BarChart3,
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
    title: "Analisis Bisnis",
    icon: TrendingUp,
    matchPrefixes: ["/analisis"],
    items: [
      { label: "Analisis Pareto A-B-C", href: "/analisis/pareto" },
      { label: "Defecta & Auto-PO", href: "/analisis/defecta" },
      { label: "Analisis Harga & Margin", href: "/analisis/harga" },
    ],
  },
  {
    id: "pengaturan",
    title: "Pengaturan",
    icon: Settings,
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
    title: "Platform SaaS",
    icon: ShieldCheck,
    matchPrefixes: ["/admin"],
    items: [{ label: "Panel SaaS (Tenant)", href: "/admin/tenants" }],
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

function SidebarContent({
  onNavigate,
  role = "OWNER",
  isPlatformAdmin = false,
  apotekCode = "APT-001",
  apotekName = "Apotek Utama",
}: SidebarUserProps & { onNavigate?: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get("tab");
  const [menuQuery, setMenuQuery] = useState("");
  const [toggledGroupId, setToggledGroupId] = useState<string | null>(null);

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

  return (
    <div className="flex h-full flex-col border-r border-rail-border bg-rail text-rail-ink">
      {/* Brand header */}
      <div className="border-b border-rail-border px-4 pb-3.5 pt-4">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-xl px-1 py-1 transition-colors hover:bg-rail-elevated/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rail-accent"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-[#fdfcfa] shadow-[0_2px_8px_rgba(30,79,214,0.35)] ring-1 ring-white/15">
            <Store className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold leading-tight text-rail-ink">
              {apotekName}
            </p>
            <p className="truncate font-mono text-[11px] text-rail-muted">
              ID {apotekCode} · FEFO POS
            </p>
          </div>
        </Link>

        {/* Quick menu search */}
        <div className="relative mt-3.5">
          <Search
            className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-rail-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={menuQuery}
            onChange={(e) => setMenuQuery(e.target.value)}
            placeholder="Cari fitur disini..."
            aria-label="Cari fitur menu"
            className="h-8.5 w-full rounded-[10px] border border-rail-border bg-rail-elevated pl-8 pr-3 text-xs font-medium text-rail-ink placeholder:text-rail-muted transition-colors focus:border-rail-accent focus:outline-none focus:ring-2 focus:ring-rail-accent/25"
          />
        </div>
      </div>

      {/* Navigation groups */}
      <nav className="chrome-scroll flex-1 space-y-1.5 overflow-y-auto px-3 py-3.5">
        {filteredGroups.map((group) => {
          const Icon = group.icon;
          const hasChildren = Boolean(group.items && group.items.length > 0);
          const isGroupMatched = isPathMatchingPrefix(
            pathname,
            group.matchPrefixes,
          );
          const isExpanded =
            Boolean(menuQuery.trim()) || expandedGroupId === group.id;

          if (!hasChildren && group.href) {
            const active = isGroupMatched;
            return (
              <Link
                key={group.id}
                href={group.href}
                onClick={onNavigate}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rail-accent ${
                  active
                    ? "bg-rail-active text-[#fdfcfa] ring-1 ring-rail-accent/40"
                    : "text-[#d7d4cc] hover:bg-rail-elevated hover:text-rail-ink"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-rail-accent" : "text-rail-muted"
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
                className="rounded-xl bg-[#20222a] p-1.5 text-rail-ink ring-1 ring-white/[0.06]"
              >
                <button
                  type="button"
                  onClick={() =>
                    setToggledGroupId(
                      expandedGroupId === group.id ? "__none__" : group.id,
                    )
                  }
                  className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-bold text-rail-ink transition-colors hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rail-accent"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className="h-4 w-4 shrink-0 text-rail-accent"
                      aria-hidden="true"
                    />
                    <span>{group.title}</span>
                  </span>
                  <ChevronDown
                    className="h-3.5 w-3.5 text-rail-muted"
                    aria-hidden="true"
                  />
                </button>

                <ul className="mt-1 space-y-0.5 px-1 pb-1">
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
                          className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rail-accent ${
                            active
                              ? "bg-rail-active font-semibold text-[#fdfcfa] ring-1 ring-rail-accent/35"
                              : "font-medium text-[#c8c5bd] hover:bg-white/[0.05] hover:text-rail-ink"
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                active ? "bg-rail-accent" : "bg-transparent"
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.badge && (
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                                active
                                  ? "bg-primary text-[#fdfcfa]"
                                  : "bg-rail-elevated text-rail-muted"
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
              className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-[#d7d4cc] transition-colors hover:bg-rail-elevated hover:text-rail-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rail-accent"
            >
              <span className="flex items-center gap-2.5">
                <Icon
                  className="h-4 w-4 shrink-0 text-rail-muted"
                  aria-hidden="true"
                />
                <span className="truncate">{group.title}</span>
              </span>
              <ChevronRight
                className="h-3.5 w-3.5 text-rail-muted"
                aria-hidden="true"
              />
            </button>
          );
        })}

        {filteredGroups.length === 0 && (
          <p className="px-3 py-4 text-center text-xs text-rail-muted">
            Menu tidak ditemukan.
          </p>
        )}
      </nav>
    </div>
  );
}

export function AppSidebar(props: SidebarUserProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      <div className="fixed bottom-4 right-4 z-40 lg:hidden print:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Buka navigasi"
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-rail text-rail-ink shadow-lg ring-2 ring-rail-accent/50"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#14161b]/55 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Tutup navigasi"
              className="absolute right-2.5 top-3 rounded-md p-1 text-rail-muted hover:bg-rail-elevated hover:text-rail-ink"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarContent {...props} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <aside className="hidden w-[256px] shrink-0 lg:block print:hidden">
        <div className="sticky top-0 h-dvh">
          <SidebarContent {...props} />
        </div>
      </aside>
    </>
  );
}
