"use client";

import {
  PrescriptionFileHandlingStatus,
  PrescriptionHandlingStatus,
} from "@prisma/client";
import { CheckCircle2, Eye, Printer } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, DrugClassBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form-controls";
import { DecimalInput, MoneyInput } from "@/components/ui/money-input";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { D } from "@/lib/decimal";
import type { PrescriptionFileDetail } from "@/server/prescriptions/dto";

export function PrescriptionFileDetailView({
  file,
  todayStr,
}: {
  file: PrescriptionFileDetail;
  todayStr: string;
}) {
  const router = useRouter();
  const [redeemDate, setRedeemDate] = useState(todayStr);
  const [priceEmbalase, setPriceEmbalase] = useState("0");
  const [priceService, setPriceService] = useState("0");
  const [notes, setNotes] = useState("");
  const [qtyMap, setQtyMap] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const it of file.items) {
      const rem = D(it.remainingQty);
      const oneCycle = D(it.qty);
      init[it.id] = rem.gte(oneCycle) ? oneCycle.toFixed(2) : rem.toFixed(2);
    }
    return init;
  });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const canRedeemMore =
    file.handlingStatus !== PrescriptionFileHandlingStatus.FULLY_REDEEMED;

  async function handleRedeem(e: React.FormEvent) {
    e.preventDefault();
    const payloadItems = file.items
      .map((it) => ({
        prescriptionFileItemId: it.id,
        qty: qtyMap[it.id] || "0",
      }))
      .filter((it) => {
        try {
          return D(it.qty).gt(0);
        } catch {
          return false;
        }
      });

    if (payloadItems.length === 0) {
      setFeedback({
        type: "err",
        text: "Isi minimal 1 item dengan kuantitas tebus > 0.",
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/prescription-files/${file.id}/redeem`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prescriptionDate: redeemDate,
          priceEmbalase,
          priceService,
          notes: notes || null,
          items: payloadItems,
        }),
      });
      const json = (await res.json()) as {
        data?: { id: string; prescriptionCode: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setFeedback({
          type: "err",
          text: json.error?.message ?? "Gagal membuat antrean penebusan.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: `Antrean resep ${json.data.prescriptionCode} berhasil dibuat dan siap ditebus di Kasir POS.`,
      });
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "Gagal terhubung ke server." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 erp-card p-4 text-xs">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-base font-bold text-foreground">
              {file.prescriptionCode}
            </span>
            <Badge tone={file.iterRx > 1 ? "purple" : "slate"}>
              Iter {file.iterRx}x
            </Badge>
            <Badge
              tone={
                file.handlingStatus ===
                PrescriptionFileHandlingStatus.FULLY_REDEEMED
                  ? "emerald"
                  : file.handlingStatus ===
                      PrescriptionFileHandlingStatus.PARTIALLY_REDEEMED
                    ? "sky"
                    : "amber"
              }
            >
              {file.handlingStatus}
            </Badge>
            {file.hasSipnap && <Badge tone="purple">SIPNAP</Badge>}
          </div>
          <p className="text-foreground-secondary">
            Pasien: <b>{file.customerName}</b>{" "}
            {file.customerAddress ? `(${file.customerAddress})` : ""} · Tanggal:{" "}
            {file.prescriptionDate}
          </p>
          <p className="text-foreground-secondary">
            Dokter: <b>{file.physicianName}</b> · SIP:{" "}
            <span className="font-mono">{file.physicianSip}</span>
          </p>
        </div>

        <Link
          href={`/resep/penerimaan/${file.id}/copy-resep`}
          className="inline-flex h-8.5 items-center gap-1.5 rounded-[10px] bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary-hover"
        >
          <Printer className="h-3.5 w-3.5" />
          Cetak Copy Resep
        </Link>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-3 py-2 text-xs font-medium ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Progres Kuota Iter per Obat */}
      <section className="erp-card p-4 space-y-3">
        <h2 className="text-sm font-semibold text-foreground">
          Daftar Obat &amp; Progres Kuota Iter
        </h2>
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="min-w-full divide-y divide-border text-xs">
            <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Produk</th>
                <th className="px-3 py-2">Golongan</th>
                <th className="px-3 py-2 text-right">Qty Resep</th>
                <th className="px-3 py-2 text-right">Kuota Total (Iter)</th>
                <th className="px-3 py-2 text-right">Sudah Ditebus</th>
                <th className="px-3 py-2 text-right">Sisa Kuota</th>
                <th className="px-3 py-2">Status Copy</th>
                <th className="px-3 py-2">Signa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {file.items.map((it) => (
                <tr key={it.id}>
                  <td className="px-3 py-2 font-semibold text-foreground">
                    {it.productName}
                  </td>
                  <td className="px-3 py-2">
                    <DrugClassBadge classification={it.drugClassification} />
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatIndonesianNumber(it.qty, 2)} {it.packagingUnitLabel}
                  </td>
                  <td className="px-3 py-2 text-right font-medium tabular-nums">
                    {formatIndonesianNumber(it.maxQty, 2)} {it.packagingUnitLabel}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-primary">
                    {formatIndonesianNumber(it.redeemedQty, 2)}
                  </td>
                  <td className="px-3 py-2 text-right font-bold tabular-nums">
                    {formatIndonesianNumber(it.remainingQty, 2)}
                  </td>
                  <td className="px-3 py-2">
                    <Badge tone="slate">{it.copyStatusLabel}</Badge>
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{it.text ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {canRedeemMore && (
        <form onSubmit={handleRedeem} className="erp-card p-4 space-y-4">
          <h2 className="text-sm font-semibold text-foreground">
            Tebus Bertahap (Buat Antrean Resep ke Kasir POS)
          </h2>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Tanggal Penebusan">
              <Input
                type="date"
                value={redeemDate}
                onChange={(e) => setRedeemDate(e.target.value)}
              />
            </Field>
            <Field label="Biaya Embalase">
              <MoneyInput value={priceEmbalase} onChange={setPriceEmbalase} />
            </Field>
            <Field label="Biaya Jasa Resep">
              <MoneyInput value={priceService} onChange={setPriceService} />
            </Field>
          </div>

          <div className="overflow-x-auto rounded-md border border-border">
            <table className="min-w-full divide-y divide-border text-xs">
              <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Produk</th>
                  <th className="px-3 py-2 text-right">Sisa Bisa Ditebus</th>
                  <th className="px-3 py-2 w-36">Qty Tebus Sekarang</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {file.items
                  .filter((it) => D(it.remainingQty).gt(0))
                  .map((it) => (
                    <tr key={it.id}>
                      <td className="px-3 py-2 font-semibold text-foreground">
                        {it.productName} ({it.packagingUnitLabel})
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatIndonesianNumber(it.remainingQty, 2)}
                      </td>
                      <td className="px-3 py-2">
                        <DecimalInput
                          dp={2}
                          value={qtyMap[it.id] ?? "0"}
                          onChange={(v) =>
                            setQtyMap((prev) => ({ ...prev, [it.id]: v }))
                          }
                        />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <Field label="Catatan Penebusan">
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>

          <div className="flex justify-end">
            <Button type="submit" disabled={submitting}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              {submitting
                ? "Membuat Antrean..."
                : "Buat Antrean Penebusan (OPEN)"}
            </Button>
          </div>
        </form>
      )}

      {/* Riwayat Resep Turunan */}
      <section className="erp-card p-4 space-y-2">
        <h2 className="text-sm font-semibold text-foreground">
          Riwayat Antrean / Penebusan Resep ({file.prescriptions.length})
        </h2>
        {file.prescriptions.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Belum ada penebusan yang dibuat dari berkas ini.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="min-w-full divide-y divide-border text-xs">
              <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">No. Antrean Resep</th>
                  <th className="px-3 py-2">Tanggal</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2 text-right">Estimasi Total</th>
                  <th className="px-3 py-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {file.prescriptions.map((rx) => (
                  <tr key={rx.id}>
                    <td className="px-3 py-2 font-mono font-semibold text-foreground">
                      {rx.prescriptionCode}
                    </td>
                    <td className="px-3 py-2 tabular-nums">
                      {rx.prescriptionDate}
                    </td>
                    <td className="px-3 py-2">
                      <Badge
                        tone={
                          rx.handlingStatus === PrescriptionHandlingStatus.OPEN
                            ? "amber"
                            : rx.handlingStatus ===
                                PrescriptionHandlingStatus.CLOSED
                              ? "emerald"
                              : "rose"
                        }
                      >
                        {rx.handlingStatus}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">
                      {formatRupiah(rx.grandTotal)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Link
                        href={`/resep/${rx.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground-secondary hover:bg-surface-subtle"
                      >
                        <Eye className="h-3 w-3" />
                        Buka Resep
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
