import { ArrowLeft, SearchX, ShoppingCart } from "lucide-react";
import Link from "next/link";

export default function GlobalNotFoundPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4 py-12 text-foreground">
      <div className="erp-card w-full max-w-md space-y-5 p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-primary-border bg-primary-soft text-primary">
          <SearchX className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-muted-foreground">
            404 · Halaman Tidak Ditemukan
          </p>
          <h1 className="text-lg font-bold tracking-tight text-heading">
            Rute Apotek Tidak Tersedia
          </h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Alamat yang Anda buka tidak ditemukan atau data sudah dipindahkan. Kembali ke Dashboard Operasional atau buka Kasir POS.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-border-strong bg-surface px-3.5 text-xs font-semibold text-foreground transition-colors hover:bg-surface-subtle"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Dashboard Utama
          </Link>
          <Link
            href="/kasir"
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
            Buka Kasir POS
          </Link>
        </div>
      </div>
    </div>
  );
}
