import { DrugClassification } from "@prisma/client";
import { CheckCircle2 } from "lucide-react";
import type { ReactNode } from "react";
import {
  DRUG_CLASS_SEMANTICS,
  getExpiryUrgency,
  getStockUrgency,
  type SemanticTone,
} from "@/lib/pharmacy-semantics";

type Tone = SemanticTone | "cobalt" | "indigo";

const TONE_CLASSES: Record<Tone, string> = {
  slate: "border-[#e1e4ee] bg-[#f4f5f9] text-[#474b60]",
  cobalt: "border-primary-border bg-primary-soft text-primary-hover",
  indigo: "border-primary-border bg-primary-soft text-primary-hover",
  emerald: "border-[#bbf7d0] bg-[#ecfdf3] text-[#16803c]",
  sky: "border-[#bae6fd] bg-[#f0f9ff] text-[#0369a1]",
  amber: "border-[#fde68a] bg-[#fffbeb] text-[#b45309]",
  rose: "border-[#fecaca] bg-[#fef2f2] text-[#dc2626]",
  purple: "border-[#d8b4fe] bg-[#f3e8ff] text-[#6d28d9]",
  crimson: "border-[#fca5a5] bg-[#fee2e2] text-[#991b1b] font-bold",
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
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function StatusPill({
  active,
  activeLabel = "Aktif",
  inactiveLabel = "Nonaktif",
  className = "",
}: {
  active: boolean;
  activeLabel?: string;
  inactiveLabel?: string;
  className?: string;
}) {
  if (active) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-heading ${className}`}
      >
        <CheckCircle2
          className="h-4 w-4 shrink-0 fill-[#16803c] text-white"
          aria-hidden="true"
        />
        <span>{activeLabel}</span>
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-quiet" aria-hidden="true" />
      <span>{inactiveLabel}</span>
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
          className="inline-block h-1.5 w-1.5 rounded-full bg-[#b91c1c]"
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
