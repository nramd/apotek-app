import { TableSkeleton } from "@/components/ui/table-shell";

export default function OperasionalLoading() {
  return (
    <div
      role="status"
      aria-label="Memuat halaman operasional"
      className="space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1.5">
          <div className="h-6 w-56 animate-pulse rounded-lg bg-border" />
          <div className="h-3.5 w-80 animate-pulse rounded bg-muted" />
        </div>
        <div className="h-9 w-36 animate-pulse rounded-lg bg-border" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="erp-card h-24 animate-pulse"
          />
        ))}
      </div>

      <TableSkeleton rows={6} />
    </div>
  );
}
