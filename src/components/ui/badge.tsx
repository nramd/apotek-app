import { DrugClassification } from "@prisma/client";
import type { ReactNode } from "react";
import {
  DRUG_CLASS_SEMANTICS,
  getExpiryUrgency,
  getStockUrgency,
  type SemanticTone,
} from "@/lib/pharmacy-semantics";

type Tone = SemanticTone | "cobalt";

const TONE_CLASSES: Record<Tone, string> = {
  slate: "border-[#dad4c8] bg-[#ece8e0] text-[#3b3936]",
  cobalt: "border-primary-border bg-primary-soft text-primary",
  emerald: "border-[#b7e1c8] bg-[#eaf6ef] text-[#115e3b]",
  sky: "border-[#bae0f5] bg-[#ecf5fc] text-[#075985]",
  amber: "border-[#f5cf87] bg-[#fef5e7] text-[#92400e]",
  rose: "border-[#f8c4d0] bg-[#fdf0f3] text-[#9f1239]",
  purple: "border-[#dfc5f8] bg-[#f5eefc] text-[#6b21a8]",
  crimson: "border-[#f29b9b] bg-[#fee2e2] text-[#7f1d1d] font-bold",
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
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${TONE_CLASSES[tone]} ${className}`}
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
