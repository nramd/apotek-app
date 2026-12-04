"use client";

import { CashAccountType } from "@prisma/client";
import { ArrowRightLeft, Landmark, Pencil, Plus, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Checkbox,
  Field,
  Input,
  Select,
  Textarea,
} from "@/components/ui/form-controls";
import { MoneyInput } from "@/components/ui/money-input";
import { formatRupiah } from "@/lib/currency";
import { D, roundMoney } from "@/lib/decimal";
import type { CashAccountDto } from "@/server/finance/dto";

const TYPE_LABEL: Record<CashAccountType, string> = {
  CASH: "Kas Tunai",
  BANK: "Rekening Bank",
  EWALLET: "Dompet Digital / QRIS",
};

export function CashAccountsManager({
  initialAccounts,
  todayStr,
}: {
  initialAccounts: CashAccountDto[];
  todayStr: string;
}) {
  const router = useRouter();
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showTransferForm, setShowTransferForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Account form state
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [accountType, setAccountType] = useState<CashAccountType>(
    CashAccountType.BANK,
  );
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolder, setAccountHolder] = useState("");
  const [openingBalance, setOpeningBalance] = useState("0");
  const [isDefault, setIsDefault] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [notes, setNotes] = useState("");

  // Transfer form state
  const activeAccounts = useMemo(
    () => initialAccounts.filter((a) => a.isActive),
    [initialAccounts],
  );
  const [fromAccountId, setFromAccountId] = useState(
    activeAccounts[0]?.id ?? "",
  );
  const [toAccountId, setToAccountId] = useState(
    activeAccounts[1]?.id ?? activeAccounts[0]?.id ?? "",
  );
  const [transferAmount, setTransferAmount] = useState("0");
  const [transferDate, setTransferDate] = useState(todayStr);
  const [transferNotes, setTransferNotes] = useState("");

  const totalBalance = useMemo(
    () =>
      initialAccounts
        .filter((a) => a.isActive)
        .reduce((acc, a) => roundMoney(acc.add(D(a.currentBalance))), D(0)),
    [initialAccounts],
  );

  function openCreateAccount() {
    setEditingId(null);
    setCode("");
    setName("");
    setAccountType(CashAccountType.BANK);
    setBankName("");
    setAccountNumber("");
    setAccountHolder("");
    setOpeningBalance("0");
    setIsDefault(false);
    setIsActive(true);
    setNotes("");
    setShowAccountForm(true);
    setShowTransferForm(false);
  }

  function openEditAccount(acc: CashAccountDto) {
    setEditingId(acc.id);
    setCode(acc.code);
    setName(acc.name);
    setAccountType(acc.accountType);
    setBankName(acc.bankName ?? "");
    setAccountNumber(acc.accountNumber ?? "");
    setAccountHolder(acc.accountHolder ?? "");
    setOpeningBalance(acc.openingBalance);
    setIsDefault(acc.isDefault);
    setIsActive(acc.isActive);
    setNotes(acc.notes ?? "");
    setShowAccountForm(true);
    setShowTransferForm(false);
  }

  async function handleSaveAccount(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const url = editingId
        ? `/api/finance/accounts/${editingId}`
        : "/api/finance/accounts";
      const method = editingId ? "PATCH" : "POST";
      const payload = editingId
        ? {
            name,
            accountType,
            bankName: bankName || null,
            accountNumber: accountNumber || null,
            accountHolder: accountHolder || null,
            isDefault,
            isActive,
            notes: notes || null,
          }
        : {
            code,
            name,
            accountType,
            bankName: bankName || null,
            accountNumber: accountNumber || null,
            accountHolder: accountHolder || null,
            openingBalance,
            isDefault,
            notes: notes || null,
          };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        data?: CashAccountDto;
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setFeedback({
          type: "err",
          text: json.error?.message ?? "Gagal menyimpan akun kas.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: `Akun kas "${json.data.name}" berhasil disimpan.`,
      });
      setShowAccountForm(false);
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "Gagal terhubung ke server." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTransfer(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/finance/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromAccountId,
          toAccountId,
          amount: transferAmount,
          transferDate,
          notes: transferNotes || null,
        }),
      });
      const json = (await res.json()) as {
        data?: { outCode: string; inCode: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setFeedback({
          type: "err",
          text: json.error?.message ?? "Gagal memproses transfer antar kas.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: `Transfer antar kas berhasil (${json.data.outCode} -> ${json.data.inCode}).`,
      });
      setTransferAmount("0");
      setTransferNotes("");
      setShowTransferForm(false);
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "Gagal terhubung ke server." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 erp-card p-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Total Saldo Kas &amp; Bank Aktif
          </p>
          <p className="text-2xl font-bold tabular-nums text-primary">
            {formatRupiah(totalBalance.toFixed(2))}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(() => {
            const qrisAcc = activeAccounts.find(
              (a) =>
                a.accountType === CashAccountType.EWALLET ||
                a.code === "EWALLET-QRIS",
            );
            const bankAcc = activeAccounts.find(
              (a) => a.accountType === CashAccountType.BANK,
            );
            if (!qrisAcc || !bankAcc || qrisAcc.id === bankAcc.id) return null;
            return (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setFromAccountId(qrisAcc.id);
                  setToAccountId(bankAcc.id);
                  setTransferAmount(
                    D(qrisAcc.currentBalance).gt(0)
                      ? qrisAcc.currentBalance
                      : "0",
                  );
                  setTransferNotes("Settlement saldo QRIS ke Rekening Bank");
                  setShowTransferForm(true);
                  setShowAccountForm(false);
                }}
              >
                <Landmark className="h-4 w-4 text-primary" aria-hidden="true" />
                Settlement QRIS &rarr; Bank
              </Button>
            );
          })()}
          <Button
            type="button"
            variant="secondary"
            disabled={activeAccounts.length < 2}
            onClick={() => {
              setShowTransferForm((v) => !v);
              setShowAccountForm(false);
            }}
          >
            <ArrowRightLeft className="h-4 w-4" />
            Transfer Antar Kas
          </Button>
          <Button type="button" onClick={openCreateAccount}>
            <Plus className="h-4 w-4" />
            Tambah Akun Kas
          </Button>
        </div>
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

      {showTransferForm && (
        <form onSubmit={handleTransfer} className="erp-card p-4 space-y-3">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <ArrowRightLeft className="h-4 w-4 text-primary" />
            Transfer / Setor Saldo Antar Akun Kas
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Dari Akun Asal">
              <Select
                value={fromAccountId}
                onChange={(e) => setFromAccountId(e.target.value)}
              >
                {activeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatRupiah(a.currentBalance)})
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Ke Akun Tujuan">
              <Select
                value={toAccountId}
                onChange={(e) => setToAccountId(e.target.value)}
              >
                {activeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatRupiah(a.currentBalance)})
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Nominal Transfer">
              <MoneyInput value={transferAmount} onChange={setTransferAmount} />
            </Field>
            <Field label="Tanggal Transfer">
              <Input
                type="date"
                value={transferDate}
                onChange={(e) => setTransferDate(e.target.value)}
              />
            </Field>
          </div>
          <Field label="Catatan Transfer">
            <Input
              value={transferNotes}
              onChange={(e) => setTransferNotes(e.target.value)}
              placeholder="Mis. Setoran kasir ke rekening operasional..."
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowTransferForm(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Memproses..." : "Eksekusi Transfer"}
            </Button>
          </div>
        </form>
      )}

      {showAccountForm && (
        <form onSubmit={handleSaveAccount} className="erp-card p-4 space-y-3">
          <h2 className="text-sm font-semibold text-foreground">
            {editingId ? "Edit Akun Kas / Bank" : "Tambah Akun Kas / Bank Baru"}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Kode Akun" required>
              <Input
                value={code}
                disabled={Boolean(editingId)}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="Mis. BANK-BCA"
                className="font-mono"
              />
            </Field>
            <Field label="Nama Akun" required>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mis. Rekening BCA Apotek"
              />
            </Field>
            <Field label="Tipe Akun">
              <Select
                value={accountType}
                onChange={(e) =>
                  setAccountType(e.target.value as CashAccountType)
                }
              >
                {Object.entries(TYPE_LABEL).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Nama Bank / Provider">
              <Input
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="BCA / Mandiri / GoPay..."
              />
            </Field>
            <Field label="Nomor Rekening">
              <Input
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                className="font-mono"
              />
            </Field>
            <Field label="Atas Nama">
              <Input
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
              />
            </Field>
            {!editingId && (
              <Field label="Saldo Awal">
                <MoneyInput
                  value={openingBalance}
                  onChange={setOpeningBalance}
                />
              </Field>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <Checkbox
              label="Jadikan akun kas default"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
            />
            {editingId && (
              <Checkbox
                label="Akun Aktif"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
            )}
          </div>

          <Field label="Catatan">
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowAccountForm(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Menyimpan..." : "Simpan Akun Kas"}
            </Button>
          </div>
        </form>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {initialAccounts.map((acc) => (
          <article key={acc.id} className="erp-card p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  {acc.accountType === CashAccountType.BANK ? (
                    <Landmark className="h-4 w-4" />
                  ) : (
                    <Wallet className="h-4 w-4" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-bold text-foreground">{acc.name}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    {acc.code} · {TYPE_LABEL[acc.accountType]}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => openEditAccount(acc)}
                aria-label={`Edit ${acc.name}`}
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div>
              <p className="text-[11px] text-muted-foreground">Saldo Saat Ini</p>
              <p className="text-xl font-bold tabular-nums text-heading">
                {formatRupiah(acc.currentBalance)}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-[11px] text-muted-foreground">
              <span className="truncate">
                {acc.bankName || acc.accountNumber
                  ? `${acc.bankName ?? ""} ${acc.accountNumber ?? ""}`.trim()
                  : "Kas internal apotek"}
              </span>
              <div className="flex gap-1">
                {acc.isDefault && <Badge tone="emerald">Default</Badge>}
                <Badge tone={acc.isActive ? "sky" : "rose"}>
                  {acc.isActive ? "Aktif" : "Nonaktif"}
                </Badge>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
