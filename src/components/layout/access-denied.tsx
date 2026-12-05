import type { ApotekRole } from "@prisma/client";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import Link from "next/link";

export function AccessDenied({
  role,
  requiredPermission,
  title = "Akses Ditolak",
  description = "Akun Anda tidak memiliki izin untuk membuka halaman ini.",
}: {
  role: ApotekRole;
  requiredPermission: string;
  title?: string;
  description?: string;
}) {
  return (
    <div className="mx-auto max-w-lg py-10">
      <div
        role="alert"
        className="erp-card space-y-4 border-rose-200 p-6 text-center"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-status-danger-soft text-status-danger">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h1 className="text-lg font-bold text-heading">{title}</h1>
          <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
        </div>
        <div className="rounded-[10px] border border-border bg-muted px-3.5 py-2.5 text-xs text-foreground-secondary">
          Peran aktif Anda:{" "}
          <span className="font-mono font-bold text-foreground">{role}</span> · Izin
          dibutuhkan:{" "}
          <span className="font-mono font-semibold text-status-danger">
            {requiredPermission}
          </span>
        </div>
        <div className="pt-1">
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}
