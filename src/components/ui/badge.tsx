import type { DrugClassification } from "@prisma/client";
import type { ReactNode } from "react";

type Tone = "slate" | "emerald" | "sky" | "amber" | "rose" | "purple";

const TONE_CLASSES: Record<Tone, string> = {
  slate: "border-slate-200 bg-slate-100 text-slate-700",
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-800",
  sky: "border-sky-200 bg-sky-50 text-sky-800",
  amber: "border-amber-200 bg-amber-50 text-amber-800",
  rose: "border-rose-200 bg-rose-50 text-rose-800",
  purple: "border-purple-200 bg-purple-100 text-purple-900",
};

export function Badge({
  tone = "slate",
  children,
  className = "",
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

const DRUG_CLASS_META: Record<
  DrugClassification,
  { label: string; tone: Tone }
> = {
  BIASA: { label: "Obat Bebas", tone: "emerald" },
  BEBAS_TERBATAS: { label: "Bebas Terbatas", tone: "sky" },
  KERAS: { label: "Obat Keras", tone: "rose" },
  PSIKOTROPIKA: { label: "Psikotropika", tone: "purple" },
  NARKOTIKA: { label: "Narkotika", tone: "purple" },
  ALKES: { label: "Alkes", tone: "slate" },
  LAINNYA: { label: "Lainnya", tone: "slate" },
};

export function DrugClassBadge({
  classification,
}: {
  classification: DrugClassification;
}) {
  const meta = DRUG_CLASS_META[classification];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function getDrugClassLabel(classification: DrugClassification): string {
  return DRUG_CLASS_META[classification].label;
}
