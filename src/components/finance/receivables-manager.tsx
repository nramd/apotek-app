"use client";

import { PaymentChannelId } from "@prisma/client";
import { Banknote, Printer } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { MoneyInput } from "@/components/ui/money-input";
import { formatRupiah } from "@/lib/currency";
import type {
  CashAccountDto,
  DebtSettlementStatus,
  ReceivableInvoiceDto,
  ReceivablePaymentDto,
} from "@/server/finance/dto";

const STATUS_BADGE: Record<
  DebtSettlementStatus,
  { label: string; tone: "amber" | "sky" | "emerald" | "rose" }
> = {
  UNPAID: { label: "Belum Lunas", tone: "amber" },
  PARTIAL: { label: "Cicilan", tone: "sky" },
  OVERDUE: { label: "Jatuh Tempo", tone: "rose" },
  PAID: { label: "Lunas", tone: "emerald" },
};

export function ReceivablesManager({
  invoices,
  payments,
  summary,
  accounts,
  todayStr,
}: {
  invoices: ReceivableInvoiceDto[];
  payments: ReceivablePaymentDto[];
  summary: {
    totalReceivable: string;
    totalOverdue: string;
    totalCollected: string;
  };
  accounts: CashAccountDto[];
  todayStr: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"INVOICES" | "HISTORY">("INVOICES");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [collectingInv, setCollectingInv] =
    useState<ReceivableInvoiceDto | null>(null);
  const [cashAccountId, setCashAccountId] = useState(
    accounts.find((a) => a.isActive && a.isDefault)?.id ??
      accounts.find((a) => a.isActive)?.id ??
      "",
  );
  const [paymentDate, setPaymentDate] = useState(todayStr);
  const [amount, setAmount] = useState("0");
  const [channelId, setChannelId] = useState<PaymentChannelId>(
    PaymentChannelId.PETTYCASH,
  );
  const [referenceNo, setReferenceNo] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter && inv.status !== statusFilter) return false;
      if (q) {
        return (
          inv.sysInvoiceCode.toLowerCase().includes(q) ||
          (inv.extInvoiceCode?.toLowerCase().includes(q) ?? false) ||
          inv.customerName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [invoices, search, statusFilter]);

  function openCollectModal(inv: ReceivableInvoiceDto) {
    setCollectingInv(inv);
    setAmount(inv.remainingAmount);
    setReferenceNo("");
    setNotes("");
    setFeedback(null);
  }

  async function handleSubmitPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!collectingInv) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/finance/receivables/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          saleInvoiceId: collectingInv.id,
          cashAccountId,
          paymentDate,
          amount,
          channelId,
          referenceNo: referenceNo || null,
          notes: notes || null,
        }),
      });
      const json = (await res.json()) as {
        data?: { code: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setFeedback({
          type: "err",
          text: json.error?.message ?? "Gagal mencatat pelunasan piutang.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: `Pelunasan piutang ${json.data.code} untuk ${collectingInv.sysInvoiceCode} berhasil dicatat.`,
      });
      setCollectingInv(null);
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "Gagal terhubung ke server." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Total Sisa Piutang Usaha
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-amber-700">
            {formatRupiah(summary.totalReceivable)}
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Sudah Jatuh Tempo (Overdue)
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-rose-700">
            {formatRupiah(summary.totalOverdue)}
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Total Piutang Tertagih
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700">
            {formatRupiah(summary.totalCollected)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 erp-card p-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={tab === "INVOICES" ? "primary" : "secondary"}
            onClick={() => setTab("INVOICES")}
          >
            Tagihan Piutang ({invoices.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={tab === "HISTORY" ? "primary" : "secondary"}
            onClick={() => setTab("HISTORY")}
          >
            Riwayat Pelunasan ({payments.length})
          </Button>
        </div>

        {tab === "INVOICES" && (
          <div className="flex flex-wrap items-center gap-2">
            <Input
              placeholder="Cari struk, PO, pelanggan..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-52"
            />
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-40"
            >
              <option value="">Semua Status</option>
              {Object.entries(STATUS_BADGE).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Select>
          </div>
        )}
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

      {collectingInv && (
        <form onSubmit={handleSubmitPayment} className="erp-card p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="text-sm font-semibold text-foreground">
              Terima Pelunasan Piutang {collectingInv.sysInvoiceCode} (
              {collectingInv.customerName})
            </h2>
            <span className="text-xs font-bold tabular-nums text-amber-700">
              Sisa Piutang: {formatRupiah(collectingInv.remainingAmount)}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Akun Kas Penerima">
              <Select
                value={cashAccountId}
                onChange={(e) => setCashAccountId(e.target.value)}
              >
                {accounts
                  .filter((a) => a.isActive)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatRupiah(a.currentBalance)})
                    </option>
                  ))}
              </Select>
            </Field>
            <Field label="Nominal Diterima">
              <MoneyInput value={amount} onChange={setAmount} />
            </Field>
            <Field label="Tanggal Terima">
              <Input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
              />
            </Field>
            <Field label="Kanal Pembayaran">
              <Select
                value={channelId}
                onChange={(e) =>
                  setChannelId(e.target.value as PaymentChannelId)
                }
              >
                <option value={PaymentChannelId.PETTYCASH}>Uang Tunai</option>
                <option value={PaymentChannelId.BANK_TRANSFER}>
                  Transfer Bank
                </option>
                <option value={PaymentChannelId.QRIS}>QRIS</option>
                <option value={PaymentChannelId.EDC}>EDC / Debit</option>
              </Select>
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="No. Referensi / TTP">
              <Input
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="Opsional..."
              />
            </Field>
            <Field label="Catatan">
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Pelunasan piutang..."
              />
            </Field>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCollectingInv(null)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              <Banknote className="h-3.5 w-3.5" />
              {submitting ? "Memproses..." : "Posting Pelunasan Piutang"}
            </Button>
          </div>
        </form>
      )}

      {tab === "INVOICES" ? (
        <div className="overflow-x-auto erp-card">
          <table className="min-w-full divide-y divide-border text-xs">
            <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5">Struk / Faktur &amp; Pelanggan</th>
                <th className="px-3 py-2.5">Jatuh Tempo</th>
                <th className="px-3 py-2.5 text-right">Piutang Awal</th>
                <th className="px-3 py-2.5 text-right">Retur Kredit</th>
                <th className="px-3 py-2.5 text-right">Tertagih</th>
                <th className="px-3 py-2.5 text-right">Sisa Piutang</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-3 py-8 text-center text-xs text-muted-foreground"
                  >
                    Tidak ada data tagihan piutang pelanggan.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => {
                  const st = STATUS_BADGE[inv.status];
                  return (
                    <tr key={inv.id} className="hover:bg-surface-subtle/80">
                      <td className="px-3 py-2">
                        <div className="font-mono font-semibold text-foreground">
                          {inv.sysInvoiceCode}
                          {inv.extInvoiceCode ? ` (${inv.extInvoiceCode})` : ""}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {inv.customerName}
                        </div>
                      </td>
                      <td className="px-3 py-2 tabular-nums text-muted-foreground">
                        <div>{inv.dueDate}</div>
                        <div className="text-[10px] text-quiet">
                          Jual: {inv.saleDate}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatRupiah(inv.creditOriginal)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                        {formatRupiah(inv.creditReturnAmount)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-emerald-700">
                        {formatRupiah(inv.paidAmount)}
                      </td>
                      <td className="px-3 py-2 text-right font-bold tabular-nums text-foreground">
                        {formatRupiah(inv.remainingAmount)}
                      </td>
                      <td className="px-3 py-2">
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/keuangan/piutang/${inv.id}/ttp`}
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2 py-1 text-[11px] font-medium text-foreground-secondary hover:bg-surface-subtle"
                          >
                            <Printer className="h-3 w-3" />
                            Cetak TTP
                          </Link>
                          {inv.status !== "PAID" && (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => openCollectModal(inv)}
                            >
                              Lunasi
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto erp-card">
          <table className="min-w-full divide-y divide-border text-xs">
            <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5">No. Bukti</th>
                <th className="px-3 py-2.5">Tanggal</th>
                <th className="px-3 py-2.5">Struk &amp; Pelanggan</th>
                <th className="px-3 py-2.5">Akun Kas</th>
                <th className="px-3 py-2.5">Kanal / Ref</th>
                <th className="px-3 py-2.5 text-right">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {payments.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-3 py-8 text-center text-xs text-muted-foreground"
                  >
                    Belum ada riwayat pelunasan piutang.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-subtle/80">
                    <td className="px-3 py-2 font-mono font-semibold text-foreground">
                      {p.code}
                    </td>
                    <td className="px-3 py-2 tabular-nums text-muted-foreground">
                      {p.paymentDate}
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-mono text-foreground">
                        {p.sysInvoiceCode}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {p.customerName}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-foreground-secondary">
                      {p.cashAccountName}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {p.channelId}
                      {p.referenceNo ? ` · ${p.referenceNo}` : ""}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums text-emerald-700">
                      {formatRupiah(p.amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
