"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function OperasionalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[OPERASIONAL_PAGE_ERROR]", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-lg py-10">
      <div
        role="alert"
        className="erp-card space-y-4 border-amber-200 p-6 text-center"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-status-warning-soft text-status-warning">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h1 className="text-lg font-bold text-heading">
            Terjadi Kendala Saat Memuat Halaman
          </h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {error.message ||
              "Sistem mengalami gangguan sementara atau Anda tidak memiliki akses ke sumber daya ini."}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <Button type="button" onClick={() => reset()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Muat Ulang
          </Button>
          <Link
            href="/"
            className="inline-flex h-9.5 items-center rounded-[10px] border border-border-strong bg-surface px-4 text-xs font-semibold text-foreground transition-colors hover:bg-surface-subtle"
          >
            Ke Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}
