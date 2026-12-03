import { ArrowRight, ClipboardList, FileCheck2, PackagePlus } from "lucide-react";
import Link from "next/link";

export type ProcurementStage = "defecta" | "orders" | "invoices" | "receive";

export function ProcurementStepsBar({
  active,
  openPoCount,
}: {
  active: ProcurementStage;
  openPoCount?: number;
}) {
  const steps: {
    id: ProcurementStage;
    href: string;
    label: string;
    icon: typeof ClipboardList;
    badge?: string;
  }[] = [
    {
      id: "defecta",
      href: "/analisis/defecta",
      label: "Analisis Defecta",
      icon: ClipboardList,
    },
    {
      id: "orders",
      href: "/pembelian/pesanan",
      label: "Surat Pesanan (PO/SP)",
      icon: FileCheck2,
      badge:
        typeof openPoCount === "number" && openPoCount > 0
          ? `${openPoCount} terbuka`
          : undefined,
    },
    {
      id: "invoices",
      href: "/pembelian",
      label: "Faktur & Stok PBF",
      icon: PackagePlus,
    },
  ];

  return (
    <nav
      aria-label="Alur Pengadaan PBF"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#dfe3e0] bg-[#fafbfa] px-3 py-2 text-xs"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {steps.map((step, idx) => {
          const Icon = step.icon;
          const isActive =
            step.id === active ||
            (active === "receive" && step.id === "invoices");
          return (
            <div key={step.id} className="flex items-center gap-1.5">
              {idx > 0 && (
                <ArrowRight
                  className="h-3.5 w-3.5 text-[#5b6b63]"
                  aria-hidden="true"
                />
              )}
              <Link
                href={step.href}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-semibold transition-colors ${
                  isActive
                    ? "border border-[#177a52]/30 bg-[#ebf4ef] text-[#126140]"
                    : "text-[#4d5d55] hover:bg-[#eef1ef] hover:text-[#15221c]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{step.label}</span>
                {step.badge && (
                  <span className="rounded-full bg-[#177a52] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#fafbfa]">
                    {step.badge}
                  </span>
                )}
              </Link>
            </div>
          );
        })}
      </div>

      {active !== "receive" && (
        <Link
          href="/pembelian/baru"
          className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#177a52] px-2.5 text-[11px] font-semibold text-[#fafbfa] transition-colors hover:bg-[#126140]"
        >
          + Terima Faktur PBF
        </Link>
      )}
    </nav>
  );
}
