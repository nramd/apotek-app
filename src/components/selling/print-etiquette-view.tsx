"use client";

import { ArrowLeft, Printer } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form-controls";
import { formatIndonesianNumber } from "@/lib/currency";
import type { SaleInvoiceDetail } from "@/server/selling/dto";
import type { ApotekSettingsDto } from "@/server/settings/queries";

export function PrintEtiquetteView({
  sale,
  settings,
}: {
  sale: SaleInvoiceDetail;
  settings: ApotekSettingsDto;
}) {
  const [theme, setTheme] = useState<"WHITE" | "BLUE">("WHITE");
  const [signaMap, setSignaMap] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const it of sale.items) {
      initial[it.id] = it.notes ?? "3 x 1 sehari sesudah makan";
    }
    return initial;
  });

  const dateStr = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(sale.userCreatedAt));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2">
          <Link
            href={`/penjualan/${sale.id}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Struk
          </Link>
          <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-white text-xs">
            <button
              type="button"
              onClick={() => setTheme("WHITE")}
              className={`cursor-pointer px-3 py-1.5 font-semibold ${
                theme === "WHITE"
                  ? "bg-primary text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              Etiket Putih (Obat Dalam)
            </button>
            <button
              type="button"
              onClick={() => setTheme("BLUE")}
              className={`cursor-pointer px-3 py-1.5 font-semibold ${
                theme === "BLUE"
                  ? "bg-sky-600 text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              Etiket Biru (Obat Luar)
            </button>
          </div>
        </div>

        <Button type="button" onClick={() => window.print()}>
          <Printer className="h-3.5 w-3.5" />
          Cetak {sale.items.length} Etiket Obat
        </Button>
      </div>

      {/* Editor aturan pakai cepat sebelum print */}
      <div className="erp-card p-3 space-y-2 print:hidden">
        <p className="text-xs font-semibold text-slate-700">
          Sesuaikan Aturan Pakai (Signa) Sebelum Cetak:
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {sale.items.map((it) => (
            <div key={it.id} className="flex items-center gap-2 text-xs">
              <span className="w-40 truncate font-medium text-slate-700">
                {it.productName}
              </span>
              <Input
                value={signaMap[it.id] ?? ""}
                onChange={(e) =>
                  setSignaMap((prev) => ({ ...prev, [it.id]: e.target.value }))
                }
                placeholder="Aturan pakai..."
              />
            </div>
          ))}
        </div>
      </div>

      {/* Grid Etiket Cetak */}
      <div className="grid gap-4 sm:grid-cols-2 print:grid-cols-2">
        {sale.items.map((it) => {
          const mut = sale.mutations.find((m) => m.productId === it.productId);
          return (
            <article
              key={it.id}
              className={`rounded-lg border-2 p-3 text-xs shadow-2xs break-inside-avoid print:shadow-none ${
                theme === "BLUE"
                  ? "border-sky-700 bg-sky-50 text-sky-950"
                  : "border-slate-800 bg-white text-slate-900"
              }`}
            >
              <header className="border-b border-current pb-1.5 text-center">
                <p className="text-xs font-bold uppercase">
                  {settings.apotekName}
                </p>
                <p className="text-[10px]">
                  {settings.address ?? "-"} · SIA: {settings.siaNumber ?? "-"}
                </p>
                <p className="text-[10px]">
                  APJ: {settings.apjName ?? "-"} (SIPA:{" "}
                  {settings.apjSipaNumber ?? "-"})
                </p>
              </header>

              <div className="mt-2 space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span>No: {sale.sysInvoiceCode}</span>
                  <span>Tgl: {dateStr}</span>
                </div>
                <p>
                  Pasien:{" "}
                  <span className="font-bold">
                    {sale.customerName ?? "Umum"}
                  </span>
                </p>
                <div className="rounded border border-current/30 bg-white/80 p-2 text-center">
                  <p className="font-bold">{it.productName}</p>
                  <p className="text-[11px]">
                    ({formatIndonesianNumber(it.qty, 2)}{" "}
                    {it.packagingUnitLabel})
                    {mut ? ` · ED: ${mut.expireDate}` : ""}
                  </p>
                  <p className="mt-1 text-xs font-extrabold uppercase">
                    {signaMap[it.id] || "-"}
                  </p>
                </div>
              </div>

              <footer className="mt-2 text-center text-[10px] font-semibold">
                {theme === "BLUE"
                  ? "OBAT LUAR — TIDAK UNTUK DITELAN"
                  : (settings.etiquetteFooter ?? "Semoga Lekas Sembuh")}
              </footer>
            </article>
          );
        })}
      </div>
    </div>
  );
}
