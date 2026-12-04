"use client";

import { PaymentMethod } from "@prisma/client";
import { Banknote } from "lucide-react";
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
  PayableInvoiceDto,
  PayablePaymentDto,
} from "@/server/finance/dto";

const STATUS_BADGE: Record<
  DebtSettlementStatus,
  { label: string; tone: "amber" | "sky" | "emerald" | "rose" }
> = {
  UNPAID: { label: "Belum Bayar", tone: "amber" },
  PARTIAL: { label: "Cicilan", tone: "sky" },
  OVERDUE: { label: "Jatuh Tempo", tone: "rose" },
  PAID: { label: "Lunas", tone: "emerald" },
};

export function PayablesManager({
  invoices,
  payments,
  summary,
  accounts,
  todayStr,
}: {
  invoices: PayableInvoiceDto[];
  payments: PayablePaymentDto[];
  summary: { totalPayable: string; totalOverdue: string; totalPaid: string };
  accounts: CashAccountDto[];
  todayStr: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"INVOICES" | "HISTORY">("INVOICES");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [payingInvoice, setPayingInvoice] = useState<PayableInvoiceDto | null>(
    null,
  );
  const [cashAccountId, setCashAccountId] = useState(
    accounts.find((a) => a.isActive && a.accountType === "BANK")?.id ??
      accounts.find((a) => a.isActive)?.id ??
      "",
  );
  const [paymentDate, setPaymentDate] = useState(todayStr);
  const [amount, setAmount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    PaymentMethod.TRANSFER,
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
          inv.invoiceCode.toLowerCase().includes(q) ||
          inv.supplierName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [invoices, search, statusFilter]);

  function openPayModal(inv: PayableInvoiceDto) {
    setPayingInvoice(inv);
    setAmount(inv.remainingAmount);
    setReferenceNo("");
    setNotes("");
    setFeedback(null);
  }

  async function handleSubmitPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payingInvoice) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/finance/payables/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purchaseInvoiceId: payingInvoice.id,
          cashAccountId,
          paymentDate,
          amount,
          paymentMethod,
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
          text: json.error?.message ?? "Gagal mencatat pembayaran utang.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: `Pembayaran utang ${json.data.code} untuk faktur ${payingInvoice.invoiceCode} berhasil dicatat.`,
      });
      setPayingInvoice(null);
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
            Total Sisa Utang Usaha
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-amber-700">
            {formatRupiah(summary.totalPayable)}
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
            Total Utang Terbayar
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700">
            {formatRupiah(summary.totalPaid)}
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
            Tagihan Utang ({invoices.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={tab === "HISTORY" ? "primary" : "secondary"}
            onClick={() => setTab("HISTORY")}
          >
            Riwayat Pembayaran ({payments.length})
          </Button>
        </div>

        {tab === "INVOICES" && (
          <div className="flex flex-wrap items-center gap-2">
            <Input
              placeholder="Cari faktur atau supplier..."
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

      {payingInvoice && (
        <form onSubmit={handleSubmitPayment} className="erp-card p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="text-sm font-semibold text-foreground">
              Bayar Utang Faktur {payingInvoice.invoiceCode} (
              {payingInvoice.supplierName})
            </h2>
            <span className="text-xs font-bold tabular-nums text-amber-700">
              Sisa Utang: {formatRupiah(payingInvoice.remainingAmount)}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Akun Kas Sumber Dana">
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
            <Field label="Nominal Bayar">
              <MoneyInput value={amount} onChange={setAmount} />
            </Field>
            <Field label="Tanggal Bayar">
              <Input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
              />
            </Field>
            <Field label="Metode Pembayaran">
              <Select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as PaymentMethod)
                }
              >
                <option value={PaymentMethod.TRANSFER}>Transfer Bank</option>
                <option value={PaymentMethod.TUNAI}>Tunai</option>
                <option value={PaymentMethod.QRIS}>QRIS</option>
                <option value={PaymentMethod.DEBIT}>Debit</option>
              </Select>
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="No. Referensi / Bukti Transfer">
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
                placeholder="Cicilan / Pelunasan..."
              />
            </Field>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setPayingInvoice(null)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              <Banknote className="h-3.5 w-3.5" />
              {submitting ? "Memproses..." : "Posting Pembayaran Utang"}
            </Button>
          </div>
        </form>
      )}

      {tab === "INVOICES" ? (
        <div className="overflow-x-auto erp-card">
          <table className="min-w-full divide-y divide-border text-xs">
            <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5">Faktur &amp; Supplier</th>
                <th className="px-3 py-2.5">Jatuh Tempo</th>
                <th className="px-3 py-2.5 text-right">Total Faktur</th>
                <th className="px-3 py-2.5 text-right">Retur Kredit</th>
                <th className="px-3 py-2.5 text-right">Sudah Dibayar</th>
                <th className="px-3 py-2.5 text-right">Sisa Utang</th>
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
                    Tidak ada data tagihan utang pembelian kredit.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => {
                  const st = STATUS_BADGE[inv.status];
                  return (
                    <tr key={inv.id} className="hover:bg-surface-subtle/80">
                      <td className="px-3 py-2">
                        <div className="font-mono font-semibold text-foreground">
                          {inv.invoiceCode}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {inv.supplierName}
                        </div>
                      </td>
                      <td className="px-3 py-2 tabular-nums text-muted-foreground">
                        <div>{inv.paymentDueDate}</div>
                        <div className="text-[10px] text-quiet">
                          Faktur: {inv.invoiceDate}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatRupiah(inv.originalAmount)}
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
                        {inv.status !== "PAID" && (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => openPayModal(inv)}
                          >
                            Bayar
                          </Button>
                        )}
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
                <th className="px-3 py-2.5">Faktur &amp; Supplier</th>
                <th className="px-3 py-2.5">Akun Kas</th>
                <th className="px-3 py-2.5">Metode / Ref</th>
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
                    Belum ada riwayat pembayaran utang.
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
                        {p.invoiceCode}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {p.supplierName}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-foreground-secondary">
                      {p.cashAccountName}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {p.paymentMethod}
                      {p.referenceNo ? ` · ${p.referenceNo}` : ""}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums text-rose-700">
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
