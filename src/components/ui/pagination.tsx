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
      <p className="text-xs text-[#4d5d55]">
        Menampilkan <span className="font-semibold tabular-nums text-[#15221c]">{meta.total}</span> data
      </p>
    );
  }

  const prevDisabled = meta.page <= 1;
  const nextDisabled = meta.page >= meta.totalPages;

  return (
    <nav
      aria-label="Navigasi halaman"
      className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4d5d55]"
    >
      <p className="tabular-nums">
        Halaman <span className="font-semibold text-[#15221c]">{meta.page}</span> dari{" "}
        <span className="font-semibold text-[#15221c]">{meta.totalPages}</span> ({meta.total} total)
      </p>

      <div className="flex items-center gap-1.5">
        {prevDisabled ? (
          <span className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#dfe3e0] bg-[#eef1ef] px-2.5 text-[#5b6b63]">
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Sebelumnya
          </span>
        ) : (
          <Link
            href={buildHref(meta.page - 1)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#cfd6d2] bg-[#fafbfa] px-2.5 font-medium text-[#15221c] transition-colors hover:bg-[#eef1ef]"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Sebelumnya
          </Link>
        )}

        {nextDisabled ? (
          <span className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#dfe3e0] bg-[#eef1ef] px-2.5 text-[#5b6b63]">
            Berikutnya
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        ) : (
          <Link
            href={buildHref(meta.page + 1)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#cfd6d2] bg-[#fafbfa] px-2.5 font-medium text-[#15221c] transition-colors hover:bg-[#eef1ef]"
          >
            Berikutnya
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>
    </nav>
  );
}
