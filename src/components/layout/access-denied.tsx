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
        className="space-y-4 rounded-xl border border-rose-200 bg-[#fafbfa] p-6 text-center"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h1 className="text-lg font-bold text-[#15221c]">{title}</h1>
          <p className="text-xs leading-relaxed text-[#4d5d55]">{description}</p>
        </div>
        <div className="rounded-lg border border-[#dfe3e0] bg-[#eef1ef] px-3.5 py-2.5 text-xs text-[#3f4f47]">
          Peran aktif Anda:{" "}
          <span className="font-mono font-bold text-[#15221c]">{role}</span> · Izin
          dibutuhkan:{" "}
          <span className="font-mono font-semibold text-rose-700">
            {requiredPermission}
          </span>
        </div>
        <div className="pt-1">
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#177a52] px-4 text-xs font-semibold text-[#fafbfa] transition-colors hover:bg-[#126140]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}
