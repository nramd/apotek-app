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
    <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border pb-3">
      <nav
        aria-label="Navigasi Dashboard Operasional"
        className="inline-flex flex-wrap rounded-[11px] border border-border bg-muted p-1 text-xs"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const isActive = t.key === active;
          return (
            <Link
              key={t.key}
              href={t.href}
              className={`inline-flex h-7.5 items-center gap-1.5 rounded-lg px-3 font-semibold transition-all ${
                isActive
                  ? "bg-surface text-primary shadow-xs ring-1 ring-border"
                  : "text-muted-foreground hover:text-foreground"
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
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-2.5 font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-primary-soft/40"
        >
          <BarChart3 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          Laba-Rugi
        </Link>
        <Link
          href="/analisis/defecta"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-2.5 font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-primary-soft/40"
        >
          <ShoppingBag className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          Defecta &amp; PO
        </Link>
        <Link
          href="/analisis/pareto"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-2.5 font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-primary-soft/40"
        >
          <TrendingUp className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          Pareto A-B-C
        </Link>
      </div>
    </div>
  );
}
