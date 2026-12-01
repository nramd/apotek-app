import {
  BarChart3,
  Boxes,
  FileSpreadsheet,
  Home,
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
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {TABS.map((t) => {
          const Icon = t.icon;
          const isActive = t.key === active;
          return (
            <Link
              key={t.key}
              href={t.href}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                isActive
                  ? "bg-primary text-white shadow-2xs"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {t.label}
            </Link>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <Link
          href="/laporan?tab=laba-rugi"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-slate-600 hover:bg-slate-50"
        >
          <BarChart3 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          Laba-Rugi
        </Link>
        <Link
          href="/analisis/pareto"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-slate-600 hover:bg-slate-50"
        >
          <TrendingUp className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          Pareto A-B-C
        </Link>
        <Link
          href="/analisis/defecta"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-slate-600 hover:bg-slate-50"
        >
          Defecta &amp; PO
        </Link>
      </div>
    </div>
  );
}
