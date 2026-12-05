import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { ReactNode } from "react";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-heading">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-[13px] text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5">{actions}</div>
      )}
    </div>
  );
}

export function TableContainer({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`overflow-hidden rounded-[14px] border border-border bg-surface shadow-[0_1px_2px_rgb(16_18_35/0.03)] ${className}`}
    >
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

export function SortableTh({
  label,
  active = false,
  direction,
  onClick,
  align = "left",
  className = "",
}: {
  label: string;
  active?: boolean;
  direction?: "asc" | "desc";
  onClick?: () => void;
  align?: "left" | "right" | "center";
  className?: string;
}) {
  const alignCls =
    align === "right"
      ? "justify-end text-right"
      : align === "center"
        ? "justify-center text-center"
        : "justify-start text-left";

  return (
    <th
      className={`px-4 py-3.5 text-[13px] font-semibold text-foreground-secondary ${
        align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left"
      } ${className}`}
    >
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md transition-colors hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${alignCls}`}
        >
          <span>{label}</span>
          {active && direction === "asc" ? (
            <ArrowUp className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          ) : active && direction === "desc" ? (
            <ArrowDown className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          ) : (
            <ArrowUpDown className="h-3.5 w-3.5 text-quiet" aria-hidden="true" />
          )}
        </button>
      ) : (
        <span>{label}</span>
      )}
    </th>
  );
}

export function FilterToolbar({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      {children}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="erp-card flex flex-col items-center justify-center border-dashed border-border-strong px-6 py-12 text-center">
      <p className="text-sm font-bold text-heading">{title}</p>
      <p className="mt-1 max-w-md text-xs text-muted-foreground">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-label="Memuat data tabel"
      className="erp-card overflow-hidden"
    >
      <div className="provenance-band px-4 py-3.5">
        <div className="h-4 w-48 animate-pulse rounded bg-border" />
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3.5">
            <div className="h-4 flex-1 animate-pulse rounded bg-muted" />
            <div className="h-4 w-24 animate-pulse rounded bg-muted" />
            <div className="h-4 w-20 animate-pulse rounded bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
