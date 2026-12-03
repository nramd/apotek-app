import {
  BarChart3,
  Boxes,
  FileSpreadsheet,
  Home,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";

export type DashboardKey = "umum" | "penjualan" | "pembelian" | "persediaan";

const TABS: {
  key: DashboardKey;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: "umum", label: "Dashboard Umum", href: "/", icon: Home },
  {
    key: "penjualan",
    label: "Penjualan",
    href: "/dashboard/penjualan",
    icon: ShoppingCart,
  },
  {
    key: "pembelian",
    label: "Pembelian & Utang",
    href: "/dashboard/pembelian",
    icon: FileSpreadsheet,
  },
  {
    key: "persediaan",
    label: "Nilai Persediaan",
    href: "/dashboard/persediaan",
    icon: Boxes,
  },
];

export function DashboardNav({ active }: { active: DashboardKey }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfe3e0] pb-2.5">
      <nav
        aria-label="Navigasi Dashboard Operasional"
        className="inline-flex flex-wrap rounded-lg border border-[#dfe3e0] bg-[#eef1ef] p-0.5 text-xs"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const isActive = t.key === active;
          return (
            <Link
              key={t.key}
              href={t.href}
              className={`inline-flex h-7 items-center gap-1.5 rounded-md px-3 font-semibold transition-colors ${
                isActive
                  ? "bg-[#177a52] text-[#fafbfa]"
                  : "text-[#4d5d55] hover:text-[#15221c]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <Link
          href="/laporan?tab=laba-rugi"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#cfd6d2] bg-[#fafbfa] px-2.5 font-semibold text-[#15221c] transition-colors hover:bg-[#eef1ef]"
        >
          <BarChart3 className="h-3.5 w-3.5 text-[#177a52]" aria-hidden="true" />
          Laba-Rugi
        </Link>
        <Link
          href="/analisis/defecta"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#cfd6d2] bg-[#fafbfa] px-2.5 font-semibold text-[#15221c] transition-colors hover:bg-[#eef1ef]"
        >
          <ShoppingBag className="h-3.5 w-3.5 text-[#177a52]" aria-hidden="true" />
          Defecta &amp; PO
        </Link>
        <Link
          href="/analisis/pareto"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#cfd6d2] bg-[#fafbfa] px-2.5 font-semibold text-[#15221c] transition-colors hover:bg-[#eef1ef]"
        >
          <TrendingUp className="h-3.5 w-3.5 text-[#177a52]" aria-hidden="true" />
          Pareto A-B-C
        </Link>
      </div>
    </div>
  );
}
