import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { PageMeta } from "@/lib/api/response";

export function Pagination({
  meta,
  buildHref,
}: {
  meta: PageMeta;
  buildHref: (page: number) => string;
}) {
  if (meta.totalPages <= 1) {
    return (
      <p className="text-xs text-muted-foreground">
        Menampilkan <span className="font-semibold tabular-nums text-foreground">{meta.total}</span> data
      </p>
    );
  }

  const prevDisabled = meta.page <= 1;
  const nextDisabled = meta.page >= meta.totalPages;

  return (
    <nav
      aria-label="Navigasi halaman"
      className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"
    >
      <p className="tabular-nums">
        Halaman <span className="font-semibold text-foreground">{meta.page}</span> dari{" "}
        <span className="font-semibold text-foreground">{meta.totalPages}</span> ({meta.total} total)
      </p>

      <div className="flex items-center gap-1.5">
        {prevDisabled ? (
          <span className="inline-flex h-8.5 items-center gap-1 rounded-[10px] border border-border bg-muted px-3 text-quiet">
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Sebelumnya
          </span>
        ) : (
          <Link
            href={buildHref(meta.page - 1)}
            className="inline-flex h-8.5 items-center gap-1 rounded-[10px] border border-border-strong bg-surface px-3 font-semibold text-foreground transition-colors hover:bg-surface-subtle"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Sebelumnya
          </Link>
        )}

        {nextDisabled ? (
          <span className="inline-flex h-8.5 items-center gap-1 rounded-[10px] border border-border bg-muted px-3 text-quiet">
            Berikutnya
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        ) : (
          <Link
            href={buildHref(meta.page + 1)}
            className="inline-flex h-8.5 items-center gap-1 rounded-[10px] border border-border-strong bg-surface px-3 font-semibold text-foreground transition-colors hover:bg-surface-subtle"
          >
            Berikutnya
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>
    </nav>
  );
}
