import { ArrowLeft, SearchX, ShoppingCart } from "lucide-react";
import Link from "next/link";

export default function GlobalNotFoundPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#f3f5f3] px-4 py-12 text-[#15221c]">
      <div className="w-full max-w-md space-y-5 rounded-xl border border-[#dfe3e0] bg-[#fafbfa] p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#dfe3e0] bg-[#eef1ef] text-[#177a52]">
          <SearchX className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#4d5d55]">
            404 · Halaman Tidak Ditemukan
          </p>
          <h1 className="text-lg font-bold tracking-tight text-[#15221c]">
            Rute Apotek Tidak Tersedia
          </h1>
          <p className="text-xs leading-relaxed text-[#4d5d55]">
            Alamat yang Anda buka tidak ditemukan atau data sudah dipindahkan. Kembali ke Dashboard Operasional atau buka Kasir POS.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#cfd6d2] bg-[#fafbfa] px-3.5 text-xs font-semibold text-[#15221c] transition-colors hover:bg-[#eef1ef]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Dashboard Utama
          </Link>
          <Link
            href="/kasir"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#177a52] px-3.5 text-xs font-semibold text-[#fafbfa] transition-colors hover:bg-[#126140]"
          >
            <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
            Buka Kasir POS
          </Link>
        </div>
      </div>
    </div>
  );
}
