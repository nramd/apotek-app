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
      <p className="text-xs text-slate-500">
        Menampilkan <span className="font-semibold text-slate-700">{meta.total}</span> data
      </p>
    );
  }

  const prevDisabled = meta.page <= 1;
  const nextDisabled = meta.page >= meta.totalPages;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
      <p className="tabular-nums">
        Halaman <span className="font-semibold text-slate-900">{meta.page}</span> dari{" "}
        <span className="font-semibold text-slate-900">{meta.totalPages}</span> ({meta.total} total)
      </p>

      <div className="flex items-center gap-1.5">
        {prevDisabled ? (
          <span className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-2.5 text-slate-400">
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Sebelumnya
          </span>
        ) : (
          <Link
            href={buildHref(meta.page - 1)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-slate-700 hover:bg-slate-50"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Sebelumnya
          </Link>
        )}

        {nextDisabled ? (
          <span className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-2.5 text-slate-400">
            Berikutnya
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        ) : (
          <Link
            href={buildHref(meta.page + 1)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-slate-700 hover:bg-slate-50"
          >
            Berikutnya
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
  );
}
