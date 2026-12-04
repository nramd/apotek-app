"use client";

import {
  CashAccountType,
  CashTransactionCategory,
  CashTransactionType,
} from "@prisma/client";
import { Download, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { MoneyInput } from "@/components/ui/money-input";
import { formatRupiah } from "@/lib/currency";
import { D, roundMoney } from "@/lib/decimal";
import type {
  CashAccountDto,
  CashbookSummaryDto,
  CashTransactionDto,
} from "@/server/finance/dto";

const CATEGORY_LABELS: Record<CashTransactionCategory, string> = {
  SALES_RECEIPT: "Penjualan / Kasir",
  PURCHASE_PAYMENT: "Pembelian Tunai",
  PAYABLE_PAYMENT: "Bayar Utang PBF",
  RECEIVABLE_PAYMENT: "Terima Piutang",
  SALE_RETURN_REFUND: "Refund Retur Jual",
  PURCHASE_RETURN_REFUND: "Refund Retur Beli",
  TRANSFER_IN: "Transfer Masuk",
  TRANSFER_OUT: "Transfer Keluar",
  OPERATING_EXPENSE: "Beban Operasional",
  OTHER_INCOME: "Pemasukan Lain",
  OPENING_BALANCE: "Saldo Awal",
};

const EXPENSE_SUGGESTIONS = [
  "Listrik, Air & Internet",
  "Gaji & Lembur Staf",
  "Sewa Gedung",
  "ATK & Perlengkapan Kemasan",
  "Kebersihan & Keamanan",
  "Lainnya",
];

export function CashbookManager({
  initialItems,
  initialSummary,
  accounts,
  todayStr,
}: {
  initialItems: CashTransactionDto[];
  initialSummary: CashbookSummaryDto;
  accounts: CashAccountDto[];
  todayStr: string;
}) {
  const router = useRouter();
  const [accountTypeTab, setAccountTypeTab] = useState<
    "ALL" | CashAccountType
  >("ALL");
  const [filterAccountId, setFilterAccountId] = useState("");
  const [filterType, setFilterType] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.isActive),
    [accounts],
  );
  const [cashAccountId, setCashAccountId] = useState(
    activeAccounts.find((a) => a.isDefault)?.id ?? activeAccounts[0]?.id ?? "",
  );
  const [txType, setTxType] = useState<"OUT" | "IN">("OUT");
  const [expenseCategory, setExpenseCategory] = useState(
    EXPENSE_SUGGESTIONS[0],
  );
  const [amount, setAmount] = useState("0");
  const [transactionDate, setTransactionDate] = useState(todayStr);
  const [description, setDescription] = useState("");
  const [referenceCode, setReferenceCode] = useState("");

  const accountTypeMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.accountType])),
    [accounts],
  );

  const filteredItems = useMemo(() => {
    return initialItems.filter((it) => {
      if (
        accountTypeTab !== "ALL" &&
        accountTypeMap.get(it.cashAccountId) !== accountTypeTab
      ) {
        return false;
      }
      if (filterAccountId && it.cashAccountId !== filterAccountId) return false;
      if (filterType && it.transactionType !== filterType) return false;
      if (filterCategory && it.category !== filterCategory) return false;
      return true;
    });
  }, [
    initialItems,
    accountTypeTab,
    accountTypeMap,
    filterAccountId,
    filterType,
    filterCategory,
  ]);

  const tabSummary = useMemo(() => {
    if (accountTypeTab === "ALL") return initialSummary;
    let totalIn = D(0);
    let totalOut = D(0);
    let totalOperatingExpense = D(0);
    let totalMdrFee = D(0);
    for (const it of filteredItems) {
      totalMdrFee = roundMoney(totalMdrFee.add(D(it.mdrFee)));
      if (it.transactionType === CashTransactionType.IN) {
        totalIn = roundMoney(totalIn.add(D(it.netAmount)));
      } else {
        totalOut = roundMoney(totalOut.add(D(it.netAmount)));
        if (it.category === CashTransactionCategory.OPERATING_EXPENSE) {
          totalOperatingExpense = roundMoney(
            totalOperatingExpense.add(D(it.amount)),
          );
        }
      }
    }
    return {
      totalIn: totalIn.toFixed(2),
      totalOut: totalOut.toFixed(2),
      netFlow: roundMoney(totalIn.sub(totalOut)).toFixed(2),
      totalOperatingExpense: totalOperatingExpense.toFixed(2),
      totalMdrFee: totalMdrFee.toFixed(2),
    };
  }, [accountTypeTab, initialSummary, filteredItems]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/finance/cashbook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cashAccountId,
          transactionType: txType,
          category:
            txType === "OUT"
              ? CashTransactionCategory.OPERATING_EXPENSE
              : CashTransactionCategory.OTHER_INCOME,
          expenseCategory: txType === "OUT" ? expenseCategory : null,
          amount,
          transactionDate,
          description,
          referenceCode: referenceCode || null,
        }),
      });
      const json = (await res.json()) as {
        data?: { code: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setFeedback({
          type: "err",
          text: json.error?.message ?? "Gagal mencatat mutasi buku kas.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: `Transaksi Buku Kas ${json.data.code} berhasil disimpan.`,
      });
      setAmount("0");
      setDescription("");
      setReferenceCode("");
      setShowForm(false);
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "Gagal terhubung ke server." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: "ALL" as const, label: "Semua Akun" },
            { key: CashAccountType.CASH, label: "Kas Tunai (Laci)" },
            { key: CashAccountType.EWALLET, label: "QRIS / E-Wallet" },
            { key: CashAccountType.BANK, label: "Rekening Bank" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setAccountTypeTab(tab.key);
                setFilterAccountId("");
              }}
              className={`h-8 cursor-pointer rounded-lg px-3 text-xs font-semibold transition-colors ${
                accountTypeTab === tab.key
                  ? "bg-primary text-white shadow-2xs"
                  : "border border-border bg-surface text-foreground-secondary hover:bg-surface-subtle"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <a
          href={`/api/reports/export?type=buku-kas${
            accountTypeTab !== "ALL" ? `&accountType=${accountTypeTab}` : ""
          }&format=csv`}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-foreground-secondary hover:bg-surface-subtle"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Export CSV
        </a>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Total Kas Masuk (Netto)
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700">
            {formatRupiah(tabSummary.totalIn)}
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Total Kas Keluar
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-rose-700">
            {formatRupiah(tabSummary.totalOut)}
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Arus Kas Bersih
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-primary">
            {formatRupiah(tabSummary.netFlow)}
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Beban Ops / MDR
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-amber-700">
            {formatRupiah(
              D(tabSummary.totalOperatingExpense)
                .add(D(tabSummary.totalMdrFee))
                .toFixed(2),
            )}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 erp-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={filterAccountId}
            onChange={(e) => setFilterAccountId(e.target.value)}
            className="w-48"
          >
            <option value="">Semua Akun Kas</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
          <Select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="w-36"
          >
            <option value="">Masuk &amp; Keluar</option>
            <option value={CashTransactionType.IN}>Kas Masuk (IN)</option>
            <option value={CashTransactionType.OUT}>Kas Keluar (OUT)</option>
          </Select>
          <Select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="w-48"
          >
            <option value="">Semua Kategori</option>
            {Object.entries(CATEGORY_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </Select>
        </div>

        <Button type="button" onClick={() => setShowForm((v) => !v)}>
          <Plus className="h-4 w-4" />
          {showForm ? "Tutup Form" : "Catat Beban / Kas Manual"}
        </Button>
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

      {showForm && (
        <form onSubmit={handleSubmit} className="erp-card p-4 space-y-3">
          <h2 className="text-sm font-semibold text-foreground">
            Catat Beban Operasional / Pemasukan Kas Lainnya
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Jenis Mutasi">
              <Select
                value={txType}
                onChange={(e) => setTxType(e.target.value as "OUT" | "IN")}
              >
                <option value="OUT">Kas Keluar — Beban Operasional</option>
                <option value="IN">Kas Masuk — Pemasukan Lain</option>
              </Select>
            </Field>
            <Field label="Akun Kas / Bank">
              <Select
                value={cashAccountId}
                onChange={(e) => setCashAccountId(e.target.value)}
              >
                {activeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatRupiah(a.currentBalance)})
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tanggal Transaksi">
              <Input
                type="date"
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
              />
            </Field>
            {txType === "OUT" && (
              <Field label="Pos Beban">
                <Select
                  value={expenseCategory}
                  onChange={(e) => setExpenseCategory(e.target.value)}
                >
                  {EXPENSE_SUGGESTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label="Nominal (Rp)">
              <MoneyInput value={amount} onChange={setAmount} />
            </Field>
            <Field label="No. Referensi / Kwitansi">
              <Input
                value={referenceCode}
                onChange={(e) => setReferenceCode(e.target.value)}
                placeholder="Opsional..."
              />
            </Field>
          </div>

          <Field label="Keterangan Transaksi" required>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mis. Pembayaran tagihan listrik apotek November 2026"
            />
          </Field>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowForm(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Menyimpan..." : "Simpan Transaksi Kas"}
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto erp-card">
        <table className="min-w-full divide-y divide-border text-xs">
          <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-3 py-2.5">Kode &amp; Tanggal</th>
              <th className="px-3 py-2.5">Akun Kas</th>
              <th className="px-3 py-2.5">Kategori</th>
              <th className="px-3 py-2.5">Keterangan</th>
              <th className="px-3 py-2.5 text-right">Bruto</th>
              <th className="px-3 py-2.5 text-right">MDR</th>
              <th className="px-3 py-2.5 text-right">Netto</th>
              <th className="px-3 py-2.5 text-right">Saldo Akhir</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filteredItems.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-3 py-8 text-center text-xs text-muted-foreground"
                >
                  Belum ada catatan mutasi pada Buku Kas.
                </td>
              </tr>
            ) : (
              filteredItems.map((it) => (
                <tr key={it.id} className="hover:bg-surface-subtle/80">
                  <td className="px-3 py-2">
                    <div className="font-mono font-semibold text-foreground">
                      {it.code}
                    </div>
                    <div className="text-[10px] tabular-nums text-quiet">
                      {it.transactionDate}
                    </div>
                  </td>
                  <td className="px-3 py-2 font-medium text-foreground">
                    {it.cashAccountName}
                  </td>
                  <td className="px-3 py-2">
                    <Badge
                      tone={
                        it.transactionType === CashTransactionType.IN
                          ? "emerald"
                          : "rose"
                      }
                    >
                      {it.transactionType} · {CATEGORY_LABELS[it.category]}
                    </Badge>
                  </td>
                  <td className="px-3 py-2 text-foreground-secondary">
                    <div>{it.description}</div>
                    {it.expenseCategory && (
                      <div className="text-[10px] text-quiet">
                        Pos: {it.expenseCategory}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                    {formatRupiah(it.amount)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-amber-700">
                    {formatRupiah(it.mdrFee)}
                  </td>
                  <td
                    className={`px-3 py-2 text-right font-semibold tabular-nums ${
                      it.transactionType === CashTransactionType.IN
                        ? "text-emerald-700"
                        : "text-rose-700"
                    }`}
                  >
                    {it.transactionType === CashTransactionType.IN ? "+" : "-"}{" "}
                    {formatRupiah(it.netAmount)}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-foreground">
                    {formatRupiah(it.balanceAfter)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
