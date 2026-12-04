"use client";

import { CheckCircle2, Lock, PlayCircle, Receipt } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/form-controls";
import { MoneyInput } from "@/components/ui/money-input";
import { formatRupiah } from "@/lib/currency";
import { D, roundMoney } from "@/lib/decimal";
import type { SessionDashboardDto } from "@/server/sessions/queries";

function formatWibDateTime(iso: string | null): string {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso));
}

export function SessionManager({ initial }: { initial: SessionDashboardDto }) {
  const router = useRouter();
  const active = initial.active;

  const [openingCash, setOpeningCash] = useState("0");
  const [openNotes, setOpenNotes] = useState("");
  const [closingCashActual, setClosingCashActual] = useState(
    active ? active.expectedDrawerCash : "0",
  );
  const [closeNotes, setCloseNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const liveVariance = active
    ? roundMoney(
        D(closingCashActual || "0").sub(D(active.expectedDrawerCash)),
      )
    : D(0);

  async function handleOpenSession(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/cashier-sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          openingCash: openingCash || "0",
          notes: openNotes,
        }),
      });
      const json = (await res.json()) as {
        data?: { code: string };
        error?: { message: string };
      };
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal membuka sesi kasir.");
        return;
      }
      setSuccessMsg(`Sesi kasir ${json.data?.code ?? ""} berhasil dibuka.`);
      setOpeningCash("0");
      setOpenNotes("");
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCloseSession(e: React.FormEvent) {
    e.preventDefault();
    if (!active) return;
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/cashier-sessions/${active.session.id}/close`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          closingCashActual: closingCashActual || "0",
          notes: closeNotes,
        }),
      });
      const json = (await res.json()) as {
        data?: { code: string };
        error?: { message: string };
      };
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal menutup sesi kasir.");
        return;
      }
      setSuccessMsg(
        `Sesi kasir ${json.data?.code ?? ""} telah ditutup. Buka sesi baru jika ingin melanjutkan transaksi POS.`,
      );
      setCloseNotes("");
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
          <span>{successMsg}</span>
        </div>
      )}

      {active ? (
        <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
          {/* Kiri: Rekap Sesi Aktif */}
          <section className="erp-card p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-base font-bold text-heading">
                    {active.session.code}
                  </span>
                  <Badge tone="emerald">SHIFT AKTIF</Badge>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Dibuka oleh <span className="font-semibold">{active.session.openedById}</span> ·{" "}
                  {formatWibDateTime(active.session.openedAt)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-muted-foreground">Total Transaksi</p>
                <p className="text-lg font-bold tabular-nums text-foreground">
                  {active.transactionCount} struk
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-surface-subtle p-3">
                <p className="text-[11px] font-medium text-muted-foreground">Modal Awal</p>
                <p className="mt-1 text-base font-bold tabular-nums text-foreground">
                  {formatRupiah(active.session.openingCash)}
                </p>
              </div>
              <div className="rounded-lg bg-surface-subtle p-3">
                <p className="text-[11px] font-medium text-muted-foreground">Omzet Shift</p>
                <p className="mt-1 text-base font-bold tabular-nums text-primary">
                  {formatRupiah(active.grossSales)}
                </p>
              </div>
              <div className="rounded-lg bg-primary-soft/60 p-3">
                <p className="text-[11px] font-semibold text-heading">
                  Ekspektasi Tunai Laci
                </p>
                <p className="mt-1 text-base font-extrabold tabular-nums text-heading">
                  {formatRupiah(active.expectedDrawerCash)}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
                  1. Kas Fisik Laci (Tunai)
                </h3>
                <div className="divide-y divide-border rounded-lg border border-emerald-200 bg-emerald-50/40">
                  {active.channelTotals
                    .filter((ch) => ch.channelId === "PETTYCASH")
                    .map((ch) => (
                      <div
                        key={ch.channelId}
                        className="flex items-center justify-between px-3 py-2 text-xs"
                      >
                        <span className="font-semibold text-foreground">
                          {ch.label}
                        </span>
                        <span className="font-bold tabular-nums text-emerald-800">
                          {formatRupiah(ch.amount)}
                        </span>
                      </div>
                    ))}
                  <div className="flex items-center justify-between px-3 py-2 text-xs">
                    <span className="font-medium text-muted-foreground">
                      Total Kembalian Tunai Diberikan
                    </span>
                    <span className="font-semibold tabular-nums text-rose-700">
                      - {formatRupiah(active.totalChange)}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-sky-800">
                    2. Penerimaan Non-Tunai (QRIS, Bank, EDC, Kredit)
                  </h3>
                  <span className="text-xs font-bold tabular-nums text-sky-800">
                    {formatRupiah(
                      active.channelTotals
                        .filter((ch) => ch.channelId !== "PETTYCASH")
                        .reduce((acc, ch) => roundMoney(acc.add(D(ch.amount))), D(0))
                        .toFixed(2),
                    )}
                  </span>
                </div>
                <div className="divide-y divide-border rounded-lg border border-border">
                  {active.channelTotals
                    .filter((ch) => ch.channelId !== "PETTYCASH")
                    .map((ch) => (
                      <div
                        key={ch.channelId}
                        className="flex items-center justify-between px-3 py-2 text-xs"
                      >
                        <span className="font-medium text-foreground-secondary">
                          {ch.label}
                        </span>
                        <span className="font-semibold tabular-nums text-foreground">
                          {formatRupiah(ch.amount)}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </section>

          {/* Kanan: Form Tutup Shift */}
          <form onSubmit={handleCloseSession} className="erp-card p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <Lock className="h-4 w-4 text-rose-600" />
              <h2 className="text-sm font-bold text-heading">
                Tutup Sesi Kasir ({active.session.code})
              </h2>
            </div>

            <p className="text-xs text-muted-foreground">
              Hitung uang tunai fisik di laci kasir. Sistem otomatis menghitung selisih terhadap modal awal + pembayaran tunai - kembalian.
            </p>

            <Field label="Uang Tunai Fisik di Laci" required>
              <MoneyInput
                value={closingCashActual}
                onChange={setClosingCashActual}
              />
            </Field>

            <div className="rounded-lg border border-border bg-surface-subtle p-3 text-xs space-y-1">
              <div className="flex justify-between text-muted-foreground">
                <span>Ekspektasi Sistem</span>
                <span className="font-semibold tabular-nums">
                  {formatRupiah(active.expectedDrawerCash)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold text-foreground-secondary">Selisih Kas (Variance)</span>
                <span
                  className={`font-bold tabular-nums ${
                    liveVariance.eq(0)
                      ? "text-primary"
                      : liveVariance.gt(0)
                        ? "text-sky-700"
                        : "text-rose-700"
                  }`}
                >
                  {liveVariance.gt(0) ? "+" : liveVariance.lt(0) ? "-" : ""}
                  {formatRupiah(liveVariance.abs().toFixed(2))}
                </span>
              </div>
            </div>

            <Field label="Catatan Tutup Shift">
              <Textarea
                rows={2}
                value={closeNotes}
                onChange={(e) => setCloseNotes(e.target.value)}
                placeholder="Catatan serah terima atau alasan selisih jika ada..."
              />
            </Field>

            <Button
              type="submit"
              variant="danger"
              disabled={submitting}
              className="w-full"
            >
              <Lock className="h-4 w-4" />
              {submitting ? "Menutup Sesi..." : "Tutup Sesi Kasir Sekarang"}
            </Button>
          </form>
        </div>
      ) : (
        <form onSubmit={handleOpenSession} className="erp-card max-w-xl p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <PlayCircle className="h-5 w-5 text-primary" />
            <div>
              <h2 className="text-sm font-bold text-heading">
                Buka Sesi Kasir Baru
              </h2>
              <p className="text-xs text-muted-foreground">
                Saat ini tidak ada sesi aktif. Buka sesi untuk mengaktifkan Kasir POS.
              </p>
            </div>
          </div>

          <Field label="Modal Awal Tunai Laci" required>
            <MoneyInput value={openingCash} onChange={setOpeningCash} />
          </Field>

          <Field label="Catatan Shift">
            <Textarea
              rows={2}
              value={openNotes}
              onChange={(e) => setOpenNotes(e.target.value)}
              placeholder="Mis. Shift Pagi / Kasir 1"
            />
          </Field>

          <Button type="submit" disabled={submitting}>
            <PlayCircle className="h-4 w-4" />
            {submitting ? "Membuka Sesi..." : "Buka Sesi Kasir"}
          </Button>
        </form>
      )}

      {/* Riwayat Shift */}
      <section className="erp-card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-border bg-surface-subtle px-4 py-3">
          <Receipt className="h-4 w-4 text-primary" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-heading">
            Riwayat 30 Sesi Kasir Terakhir
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border text-xs">
            <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5">Kode Sesi</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Waktu Buka</th>
                <th className="px-3 py-2.5">Waktu Tutup</th>
                <th className="px-3 py-2.5 text-right">Trx</th>
                <th className="px-3 py-2.5 text-right">Modal Awal</th>
                <th className="px-3 py-2.5 text-right">Ekspektasi</th>
                <th className="px-3 py-2.5 text-right">Aktual</th>
                <th className="px-3 py-2.5 text-right">Selisih</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {initial.history.map((s) => (
                <tr key={s.id} className="hover:bg-surface-subtle/60">
                  <td className="px-3 py-2.5 font-mono font-bold text-foreground">
                    {s.code}
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge tone={s.isClosed ? "slate" : "emerald"}>
                      {s.isClosed ? "Ditutup" : "Aktif"}
                    </Badge>
                  </td>
                  <td className="px-3 py-2.5 tabular-nums text-muted-foreground">
                    {formatWibDateTime(s.openedAt)}
                  </td>
                  <td className="px-3 py-2.5 tabular-nums text-muted-foreground">
                    {formatWibDateTime(s.closedAt)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {s.transactionCount}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {formatRupiah(s.openingCash)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {s.closingCashExpected
                      ? formatRupiah(s.closingCashExpected)
                      : "-"}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {s.closingCashActual
                      ? formatRupiah(s.closingCashActual)
                      : "-"}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                    {s.cashVariance ? formatRupiah(s.cashVariance) : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
