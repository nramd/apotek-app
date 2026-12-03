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
          <div className="h-6 w-56 animate-pulse rounded-lg bg-[#dfe3e0]" />
          <div className="h-3.5 w-80 animate-pulse rounded bg-[#eef1ef]" />
        </div>
        <div className="h-9 w-36 animate-pulse rounded-lg bg-[#dfe3e0]" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-20 animate-pulse rounded-xl border border-[#dfe3e0] bg-[#fafbfa]"
          />
        ))}
      </div>

      <TableSkeleton rows={6} />
    </div>
  );
}
