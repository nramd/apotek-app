import type { ReactNode } from "react";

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
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#cfd6d2] bg-[#fafbfa] px-6 py-12 text-center">
      <p className="text-sm font-bold text-[#15221c]">{title}</p>
      <p className="mt-1 max-w-md text-xs text-[#4d5d55]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-label="Memuat data tabel"
      className="overflow-hidden rounded-xl border border-[#dfe3e0] bg-[#fafbfa]"
    >
      <div className="border-b border-[#dfe3e0] bg-[#f3f5f3] px-4 py-3">
        <div className="h-4 w-48 animate-pulse rounded bg-[#dfe3e0]" />
      </div>
      <div className="divide-y divide-[#dfe3e0]">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3">
            <div className="h-4 flex-1 animate-pulse rounded bg-[#eef1ef]" />
            <div className="h-4 w-24 animate-pulse rounded bg-[#eef1ef]" />
            <div className="h-4 w-20 animate-pulse rounded bg-[#eef1ef]" />
          </div>
        ))}
      </div>
    </div>
  );
}
