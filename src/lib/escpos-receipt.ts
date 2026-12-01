import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { D } from "@/lib/decimal";
import type { SaleInvoiceDetail } from "@/server/selling/dto";
import type { ApotekSettingsDto } from "@/server/settings/queries";

function wrapText(text: string, width: number): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const words = clean.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const w of words) {
    if (w.length > width) {
      if (current) {
        lines.push(current);
        current = "";
      }
      for (let i = 0; i < w.length; i += width) {
        lines.push(w.slice(i, i + width));
      }
      continue;
    }
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= width) {
      current = `${current} ${w}`;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function centerText(text: string, width: number): string {
  const clean = text.trim().slice(0, width);
  const pad = Math.max(0, Math.floor((width - clean.length) / 2));
  return `${" ".repeat(pad)}${clean}`;
}

function leftRight(left: string, right: string, width: number): string {
  const r = right.slice(0, width);
  const maxLeft = Math.max(0, width - r.length - 1);
  const l = left.slice(0, maxLeft);
  const spaces = Math.max(1, width - l.length - r.length);
  return `${l}${" ".repeat(spaces)}${r}`.slice(0, width);
}

function sanitizeAscii(text: string): string {
  return text.replace(/[^\x20-\x7E\n]/g, "");
}

/**
 * Menghasilkan teks struk tepat 32 karakter/baris (area cetak 48mm pada kertas 58mm Iware C58XS).
 */
export function buildEscPosReceiptText(
  sale: SaleInvoiceDetail,
  settings: ApotekSettingsDto,
  columns = 32,
): string {
  const divider = "-".repeat(columns);
  const lines: string[] = [];

  for (const h of wrapText(settings.apotekName.toUpperCase(), columns)) {
    lines.push(centerText(h, columns));
  }
  if (settings.address) {
    for (const a of wrapText(settings.address, columns)) {
      lines.push(centerText(a, columns));
    }
  }
  if (settings.phone) {
    lines.push(centerText(`Telp: ${settings.phone}`, columns));
  }
  if (settings.siaNumber) {
    lines.push(centerText(`SIA: ${settings.siaNumber}`, columns));
  }
  if (settings.receiptHeader) {
    for (const rh of settings.receiptHeader.split("\n")) {
      for (const wrapped of wrapText(rh, columns)) {
        lines.push(centerText(wrapped, columns));
      }
    }
  }

  lines.push(divider);
  lines.push(leftRight(sale.sysInvoiceCode, `PIN:${sale.accessCode}`, columns));
  const formattedTime = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(sale.userCreatedAt));
  lines.push(leftRight(formattedTime, `Sesi:${sale.sessionCode}`, columns));
  lines.push(...wrapText(`Pasien: ${sale.customerName ?? "Umum"}`, columns));
  if (sale.physicianName) {
    lines.push(...wrapText(`Dokter: ${sale.physicianName}`, columns));
  }
  if (sale.isVoided) {
    lines.push(centerText("*** VOID / BATAL ***", columns));
  }

  lines.push(divider);
  let subtotalItems = D(0);
  for (const it of sale.items) {
    subtotalItems = subtotalItems.add(D(it.subtotal));
    lines.push(...wrapText(it.productName, columns));
    const qtyUnit = `${formatIndonesianNumber(it.qty, 2)} ${it.packagingUnitLabel} x ${formatRupiah(it.priceSellPerPackage)}`;
    lines.push(leftRight(qtyUnit, formatRupiah(it.subtotal), columns));
    if (D(it.subtotalDiscount).gt(0)) {
      lines.push(
        leftRight("  Diskon Item", `-${formatRupiah(it.subtotalDiscount)}`, columns),
      );
    }
  }

  lines.push(divider);
  lines.push(
    leftRight("Subtotal", formatRupiah(subtotalItems.toFixed(2)), columns),
  );
  if (D(sale.priceDiscount).gt(0)) {
    lines.push(
      leftRight("Diskon Faktur", `-${formatRupiah(sale.priceDiscount)}`, columns),
    );
  }
  if (D(sale.voucherDiscount).gt(0)) {
    lines.push(
      leftRight(
        `Voucher ${sale.voucherCode ?? ""}`.trim(),
        `-${formatRupiah(sale.voucherDiscount)}`,
        columns,
      ),
    );
  }
  if (D(sale.priceShipping).gt(0)) {
    lines.push(leftRight("Ongkir", formatRupiah(sale.priceShipping), columns));
  }
  if (D(sale.priceService).gt(0)) {
    lines.push(leftRight("Jasa Resep", formatRupiah(sale.priceService), columns));
  }
  if (D(sale.priceEmbalase).gt(0)) {
    lines.push(leftRight("Embalase", formatRupiah(sale.priceEmbalase), columns));
  }

  lines.push(divider);
  lines.push(leftRight("GRAND TOTAL", formatRupiah(sale.grandTotal), columns));

  for (const pay of sale.payments) {
    lines.push(leftRight(pay.label, formatRupiah(pay.amount), columns));
    if (pay.qrisRef) {
      lines.push(...wrapText(`  Ref QRIS: ${pay.qrisRef}`, columns));
    }
  }
  lines.push(leftRight("Kembalian", formatRupiah(sale.changeAmount), columns));

  lines.push(divider);
  if (settings.receiptFooter) {
    for (const rf of settings.receiptFooter.split("\n")) {
      for (const wrapped of wrapText(rf, columns)) {
        lines.push(centerText(wrapped, columns));
      }
    }
  } else {
    lines.push(centerText("Terima kasih, semoga lekas sehat", columns));
  }

  return lines.map((l) => sanitizeAscii(l).slice(0, columns)).join("\n");
}

/**
 * Mengonversi struk menjadi byte stream ESC/POS untuk printer thermal 58mm Iware C58XS.
 */
export function buildEscPosReceiptBytes(
  sale: SaleInvoiceDetail,
  settings: ApotekSettingsDto,
  columns = 32,
): Uint8Array {
  const encoder = new TextEncoder();
  const text = buildEscPosReceiptText(sale, settings, columns);
  const chunks: number[] = [];

  // ESC @ (Reset printer)
  chunks.push(0x1b, 0x40);
  // ESC a 0 (Rata kiri default karena tiap baris sudah di-pad presisi 32 kolom)
  chunks.push(0x1b, 0x61, 0x00);

  const lines = text.split("\n");
  for (const line of lines) {
    const isTotal = line.startsWith("GRAND TOTAL");
    if (isTotal) {
      chunks.push(0x1b, 0x45, 0x01); // Bold ON
    }
    const encoded = encoder.encode(`${line}\n`);
    for (const b of encoded) {
      chunks.push(b);
    }
    if (isTotal) {
      chunks.push(0x1b, 0x45, 0x00); // Bold OFF
    }
  }

  // Feed 4 baris lalu perintah potong standar (GS V 66 0)
  chunks.push(0x1b, 0x64, 0x04);
  chunks.push(0x1d, 0x56, 0x42, 0x00);

  return new Uint8Array(chunks);
}
