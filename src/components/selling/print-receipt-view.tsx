"use client";

import { ArrowLeft, Bluetooth, Eye, Printer, Usb } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { D } from "@/lib/decimal";
import {
  buildEscPosReceiptBytes,
  buildEscPosReceiptText,
} from "@/lib/escpos-receipt";
import {
  printViaWebBluetooth,
  printViaWebSerial,
} from "@/lib/thermal-printer";
import type { SaleInvoiceDetail } from "@/server/selling/dto";
import type { ApotekSettingsDto } from "@/server/settings/queries";

export function PrintReceiptView({
  sale,
  settings,
}: {
  sale: SaleInvoiceDetail;
  settings: ApotekSettingsDto;
}) {
  const [paperWidth, setPaperWidth] = useState<"58mm" | "80mm">(
    settings.receiptPaperSize,
  );
  const [showSimulator, setShowSimulator] = useState(false);
  const [printingMode, setPrintingMode] = useState<string | null>(null);
  const [printFeedback, setPrintFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const subTotalItems = sale.items.reduce(
    (acc, it) => acc.add(D(it.subtotal)),
    D(0),
  );

  const columns = paperWidth === "58mm" ? 32 : 42;
  const escPosText = useMemo(
    () => buildEscPosReceiptText(sale, settings, columns),
    [sale, settings, columns],
  );

  async function handleEscPosPrint(mode: "serial" | "ble") {
    setPrintingMode(mode);
    setPrintFeedback(null);
    try {
      const bytes = buildEscPosReceiptBytes(sale, settings, columns);
      if (mode === "serial") {
        await printViaWebSerial(bytes, 9600);
        setPrintFeedback({
          type: "ok",
          text: `Perintah cetak ESC/POS (${bytes.length} byte) terkirim via port USB/Serial.`,
        });
      } else {
        await printViaWebBluetooth(bytes);
        setPrintFeedback({
          type: "ok",
          text: `Perintah cetak ESC/POS (${bytes.length} byte) terkirim via Bluetooth BLE.`,
        });
      }
    } catch (err) {
      setPrintFeedback({
        type: "err",
        text:
          err instanceof Error
            ? err.message
            : "Gagal mengirim data ke printer thermal.",
      });
    } finally {
      setPrintingMode(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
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
              onClick={() => setPaperWidth("58mm")}
              className={`cursor-pointer px-3 py-1.5 font-semibold ${
                paperWidth === "58mm"
                  ? "bg-primary text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              58mm
            </button>
            <button
              type="button"
              onClick={() => setPaperWidth("80mm")}
              className={`cursor-pointer px-3 py-1.5 font-semibold ${
                paperWidth === "80mm"
                  ? "bg-primary text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              80mm
            </button>
          </div>
          <Button
            type="button"
            size="sm"
            variant={showSimulator ? "cobalt" : "secondary"}
            onClick={() => setShowSimulator((v) => !v)}
          >
            <Eye className="h-3.5 w-3.5" />
            Simulator ESC/POS {columns}-Kolom
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={printingMode !== null}
            onClick={() => void handleEscPosPrint("serial")}
          >
            <Usb className="h-3.5 w-3.5" />
            {printingMode === "serial"
              ? "Mencetak..."
              : "Cetak USB/BT Serial (ESC/POS)"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={printingMode !== null}
            onClick={() => void handleEscPosPrint("ble")}
          >
            <Bluetooth className="h-3.5 w-3.5" />
            {printingMode === "ble"
              ? "Mencetak..."
              : "Cetak BLE Bluetooth (ESC/POS)"}
          </Button>
          <Button type="button" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Cetak Struk Thermal ({paperWidth})
          </Button>
        </div>
      </div>

      {printFeedback && (
        <div
          className={`rounded-lg border px-3.5 py-2 text-xs font-medium print:hidden ${
            printFeedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {printFeedback.text}
        </div>
      )}

      {showSimulator && (
        <section className="mx-auto max-w-md rounded-xl border border-emerald-200 bg-slate-950 p-4 text-emerald-300 shadow-sm print:hidden">
          <p className="mb-2 text-[11px] font-semibold text-emerald-400">
            Simulator Output Raw ESC/POS Iware C58XS ({columns} Karakter/Baris)
          </p>
          <pre className="overflow-x-auto font-mono text-[11px] leading-snug">
            {escPosText}
          </pre>
        </section>
      )}

      <article
        className={`mx-auto rounded-xl border border-slate-300 bg-white p-4 font-mono text-[11px] leading-relaxed text-slate-900 shadow-xs print:border-0 print:p-0 print:shadow-none ${
          paperWidth === "58mm" ? "w-[240px]" : "w-[320px]"
        }`}
      >
        <div className="border-b border-dashed border-slate-400 pb-2 text-center">
          <p className="text-xs font-bold uppercase">{settings.apotekName}</p>
          {settings.address && <p className="text-[10px]">{settings.address}</p>}
          {settings.phone && (
            <p className="text-[10px]">Telp: {settings.phone}</p>
          )}
          {settings.siaNumber && (
            <p className="text-[10px]">SIA: {settings.siaNumber}</p>
          )}
          {settings.receiptHeader && (
            <p className="mt-1 whitespace-pre-line text-[10px] italic">
              {settings.receiptHeader}
            </p>
          )}
        </div>

        <div className="border-b border-dashed border-slate-400 py-2 text-[10px]">
          <div className="flex justify-between">
            <span>No: {sale.sysInvoiceCode}</span>
            <span>PIN: {sale.accessCode}</span>
          </div>
          <div className="flex justify-between">
            <span>
              {new Intl.DateTimeFormat("id-ID", {
                dateStyle: "short",
                timeStyle: "short",
                timeZone: "Asia/Jakarta",
              }).format(new Date(sale.userCreatedAt))}
            </span>
            <span>Sesi: {sale.sessionCode}</span>
          </div>
          <div>Pelanggan: {sale.customerName ?? "Umum"}</div>
          {sale.physicianName && <div>Dokter: {sale.physicianName}</div>}
          {sale.isVoided && (
            <div className="mt-1 text-center font-bold">*** VOID / BATAL ***</div>
          )}
        </div>

        <div className="border-b border-dashed border-slate-400 py-2 space-y-1.5">
          {sale.items.map((it) => (
            <div key={it.id}>
              <div className="font-semibold">{it.productName}</div>
              <div className="flex justify-between text-[10px]">
                <span>
                  {formatIndonesianNumber(it.qty, 2)} {it.packagingUnitLabel} x{" "}
                  {formatRupiah(it.priceSellPerPackage)}
                </span>
                <span>{formatRupiah(it.subtotal)}</span>
              </div>
              {D(it.subtotalDiscount).gt(0) && (
                <div className="flex justify-between text-[10px] text-slate-600">
                  <span>Diskon item</span>
                  <span>-{formatRupiah(it.subtotalDiscount)}</span>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="border-b border-dashed border-slate-400 py-2 space-y-0.5 text-[10px]">
          <div className="flex justify-between">
            <span>Subtotal Item</span>
            <span>{formatRupiah(subTotalItems.toFixed(2))}</span>
          </div>
          {D(sale.priceDiscount).gt(0) && (
            <div className="flex justify-between">
              <span>Diskon Faktur</span>
              <span>-{formatRupiah(sale.priceDiscount)}</span>
            </div>
          )}
          {D(sale.voucherDiscount).gt(0) && (
            <div className="flex justify-between">
              <span>
                Voucher{sale.voucherCode ? ` (${sale.voucherCode})` : ""}
              </span>
              <span>-{formatRupiah(sale.voucherDiscount)}</span>
            </div>
          )}
          {D(sale.priceShipping).gt(0) && (
            <div className="flex justify-between">
              <span>Ongkos Kirim</span>
              <span>{formatRupiah(sale.priceShipping)}</span>
            </div>
          )}
          {D(sale.priceEmbalase).gt(0) && (
            <div className="flex justify-between">
              <span>Embalase</span>
              <span>{formatRupiah(sale.priceEmbalase)}</span>
            </div>
          )}
          {D(sale.priceService).gt(0) && (
            <div className="flex justify-between">
              <span>Jasa / Servis</span>
              <span>{formatRupiah(sale.priceService)}</span>
            </div>
          )}
          <div className="flex justify-between pt-1 text-xs font-bold">
            <span>GRAND TOTAL</span>
            <span>{formatRupiah(sale.grandTotal)}</span>
          </div>
        </div>

        <div className="border-b border-dashed border-slate-400 py-2 space-y-0.5 text-[10px]">
          {sale.payments.map((p) => (
            <div key={p.id}>
              <div className="flex justify-between">
                <span>{p.label}</span>
                <span>{formatRupiah(p.amount)}</span>
              </div>
              {p.qrisRef && (
                <div className="text-[9px] text-slate-600">
                  Ref QRIS: {p.qrisRef}
                </div>
              )}
            </div>
          ))}
          <div className="flex justify-between font-bold">
            <span>Kembalian</span>
            <span>{formatRupiah(sale.changeAmount)}</span>
          </div>
        </div>

        <div className="pt-2 text-center text-[10px]">
          <p className="whitespace-pre-line">
            {settings.receiptFooter ?? "Terima kasih, semoga lekas sembuh."}
          </p>
        </div>
      </article>
    </div>
  );
}
