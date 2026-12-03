import { DrugClassification } from "@prisma/client";
import type { ReactNode } from "react";
import {
  DRUG_CLASS_SEMANTICS,
  getExpiryUrgency,
  getStockUrgency,
  type SemanticTone,
} from "@/lib/pharmacy-semantics";

type Tone = SemanticTone;

const TONE_CLASSES: Record<Tone, string> = {
  slate: "border-[#d8ddda] bg-[#eef1ef] text-[#3f4f47]",
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-800",
  sky: "border-sky-200 bg-sky-50 text-sky-800",
  amber: "border-amber-300 bg-amber-50 text-amber-900",
  rose: "border-rose-200 bg-rose-50 text-rose-800",
  purple: "border-purple-300 bg-purple-50 text-purple-900",
  crimson: "border-red-400 bg-red-100 text-red-950 font-bold",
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

export function DrugClassBadge({
  classification,
}: {
  classification: DrugClassification;
}) {
  const meta = DRUG_CLASS_SEMANTICS[classification];
  const isNarkotika = classification === DrugClassification.NARKOTIKA;
  return (
    <Badge tone={meta.tone}>
      {isNarkotika && (
        <span
          aria-hidden="true"
          className="inline-block h-1.5 w-1.5 rounded-full bg-red-700"
        />
      )}
      {meta.label}
    </Badge>
  );
}

export function getDrugClassLabel(classification: DrugClassification): string {
  return DRUG_CLASS_SEMANTICS[classification].label;
}

export function ExpiryBadge({
  expireDate,
  batchCode,
  className = "",
}: {
  expireDate: string | null;
  batchCode?: string | null;
  className?: string;
}) {
  const info = getExpiryUrgency(expireDate);
  return (
    <Badge tone={info.tone} className={`tabular-nums ${className}`}>
      {batchCode ? <span className="font-mono">{batchCode} ·</span> : null}
      <span>{info.label}</span>
    </Badge>
  );
}

export function StockStatusBadge({
  stockBase,
  minStock = 0,
  unitLabel,
  className = "",
}: {
  stockBase: string | number;
  minStock?: number;
  unitLabel?: string | null;
  className?: string;
}) {
  const info = getStockUrgency(stockBase, minStock);
  const qtyNum = typeof stockBase === "number" ? stockBase : Number(stockBase);
  const qtyText = Number.isFinite(qtyNum)
    ? new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(qtyNum)
    : String(stockBase);

  return (
    <Badge tone={info.tone} className={`tabular-nums ${className}`}>
      <span>{info.label}</span>
      <span>· {qtyText}{unitLabel ? ` ${unitLabel}` : ""}</span>
    </Badge>
  );
}
