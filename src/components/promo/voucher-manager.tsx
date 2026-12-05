"use client";

import { Plus, TicketPercent } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, StatusPill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Checkbox,
  Field,
  Input,
  Select,
  Textarea,
} from "@/components/ui/form-controls";
import { Switch } from "@/components/ui/switch";
import {
  EmptyState,
  SortableTh,
  TableContainer,
} from "@/components/ui/table-shell";
import { useTableSort } from "@/components/ui/use-table-sort";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import type { VoucherDto } from "@/server/promo/dto";

export function VoucherManager({
  initialVouchers,
  todayWib,
  defaultEndWib,
}: {
  initialVouchers: VoucherDto[];
  todayWib: string;
  defaultEndWib: string;
}) {
  const router = useRouter();
  const [vouchers, setVouchers] = useState<VoucherDto[]>(initialVouchers);
  const [showForm, setShowForm] = useState(false);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FIXED">(
    "PERCENT",
  );
  const [discountValue, setDiscountValue] = useState("");
  const [maxDiscountValue, setMaxDiscountValue] = useState("");
  const [minPurchaseAmount, setMinPurchaseAmount] = useState("0");
  const [startsAt, setStartsAt] = useState(todayWib);
  const [endsAt, setEndsAt] = useState(defaultEndWib);
  const [quota, setQuota] = useState("");
  const [maxUsesPerCustomer, setMaxUsesPerCustomer] = useState("");
  const [membershipCode, setMembershipCode] = useState("");
  const [requireCustomer, setRequireCustomer] = useState(false);
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/promo/vouchers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          name: name.trim(),
          discountType,
          discountValue: discountValue.trim(),
          maxDiscountValue: maxDiscountValue.trim() || null,
          minPurchaseAmount: minPurchaseAmount.trim() || "0",
          requireCustomer,
          membershipCode: membershipCode.trim() || null,
          startsAt,
          endsAt,
          quota: quota.trim() ? Number(quota.trim()) : null,
          maxUsesPerCustomer: maxUsesPerCustomer.trim()
            ? Number(maxUsesPerCustomer.trim())
            : null,
          isActive: true,
          notes: notes.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: json?.error?.message ?? "Gagal membuat voucher diskon.",
        });
        return;
      }

      const created = json.data as VoucherDto;
      setVouchers((prev) => [created, ...prev]);
      setCode("");
      setName("");
      setDiscountValue("");
      setMaxDiscountValue("");
      setMinPurchaseAmount("0");
      setQuota("");
      setMaxUsesPerCustomer("");
      setMembershipCode("");
      setRequireCustomer(false);
      setNotes("");
      setShowForm(false);
      setFeedback({
        type: "success",
        text: `Voucher "${created.code}" berhasil dibuat.`,
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Terjadi kesalahan jaringan saat menyimpan voucher.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(voucher: VoucherDto) {
    setTogglingId(voucher.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/promo/vouchers/${voucher.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !voucher.isActive }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: json?.error?.message ?? "Gagal memperbarui status voucher.",
        });
        return;
      }
      const updated = json.data as VoucherDto;
      setVouchers((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Terjadi kesalahan jaringan saat memperbarui status voucher.",
      });
    } finally {
      setTogglingId(null);
    }
  }

  const activeCount = vouchers.filter((v) => v.isActive).length;
  const totalRedeemed = vouchers.reduce((acc, v) => acc + v.usedCount, 0);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Total Voucher
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-heading">
            {vouchers.length}
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Voucher Aktif
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-status-success">
            {activeCount}
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Total Redeem
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
            {totalRedeemed} transaksi
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Kode voucher divalidasi langsung di Kasir POS (syarat minimal belanja, kuota global, batas per pasien, dan membership).
        </p>
        <Button
          variant={showForm ? "secondary" : "primary"}
          size="sm"
          onClick={() => setShowForm((v) => !v)}
        >
          <Plus className="h-4 w-4" />
          {showForm ? "Tutup Form" : "Buat Voucher Baru"}
        </Button>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="erp-card space-y-4 p-4">
          <div className="flex items-center gap-2 border-b border-border pb-2.5">
            <TicketPercent className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-bold text-heading">
              Form Voucher Diskon Baru
            </h2>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Kode Voucher" required hint="Tanpa spasi (misal SEHAT10)">
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="SEHAT10"
                required
              />
            </Field>
            <Field label="Nama Program Voucher" required className="md:col-span-2">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Voucher Akhir Pekan 10%"
                required
              />
            </Field>
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <Field label="Tipe Potongan" required>
              <Select
                value={discountType}
                onChange={(e) =>
                  setDiscountType(e.target.value as "PERCENT" | "FIXED")
                }
              >
                <option value="PERCENT">Persentase (%)</option>
                <option value="FIXED">Nominal (Rp)</option>
              </Select>
            </Field>
            <Field
              label={discountType === "PERCENT" ? "Diskon (%)" : "Potongan (Rp)"}
              required
            >
              <Input
                type="number"
                min="0.01"
                max={discountType === "PERCENT" ? "100" : undefined}
                step="any"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                placeholder={discountType === "PERCENT" ? "10" : "15000"}
                required
              />
            </Field>
            <Field label="Maksimal Potongan (Rp)" hint="Khusus voucher %, opsional">
              <Input
                type="number"
                min="1"
                step="any"
                value={maxDiscountValue}
                onChange={(e) => setMaxDiscountValue(e.target.value)}
                placeholder="25000"
              />
            </Field>
            <Field label="Minimal Belanja (Rp)" required>
              <Input
                type="number"
                min="0"
                step="any"
                value={minPurchaseAmount}
                onChange={(e) => setMinPurchaseAmount(e.target.value)}
                required
              />
            </Field>
          </div>

          <div className="grid gap-3 md:grid-cols-5">
            <Field label="Mulai Berlaku" required>
              <Input
                type="date"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                required
              />
            </Field>
            <Field label="Berakhir" required>
              <Input
                type="date"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                required
              />
            </Field>
            <Field label="Kuota Global">
              <Input
                type="number"
                min="1"
                value={quota}
                onChange={(e) => setQuota(e.target.value)}
                placeholder="Tanpa batas"
              />
            </Field>
            <Field label="Batas / Pasien">
              <Input
                type="number"
                min="1"
                value={maxUsesPerCustomer}
                onChange={(e) => setMaxUsesPerCustomer(e.target.value)}
                placeholder="Tanpa batas"
              />
            </Field>
            <Field label="Kode Membership">
              <Input
                value={membershipCode}
                onChange={(e) => setMembershipCode(e.target.value)}
                placeholder="Opsional (misal VIP)"
              />
            </Field>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Checkbox
              label="Wajib memilih pelanggan / pasien terdaftar saat penukaran voucher"
              checked={requireCustomer}
              onChange={(e) => setRequireCustomer(e.target.checked)}
            />
          </div>

          <Field label="Catatan (Opsional)">
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Syarat & ketentuan internal untuk kasir..."
            />
          </Field>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowForm(false)}
            >
              Batal
            </Button>
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting ? "Menyimpan..." : "Simpan Voucher"}
            </Button>
          </div>
        </form>
      )}

      {vouchers.length === 0 ? (
        <EmptyState
          title="Belum ada voucher diskon"
          description="Buat kode voucher promosi agar kasir dapat menerapkan potongan langsung saat checkout."
        />
      ) : (
        <VoucherTable
          vouchers={vouchers}
          togglingId={togglingId}
          onToggle={(v) => void handleToggle(v)}
        />
      )}
    </div>
  );
}

function VoucherTable({
  vouchers,
  togglingId,
  onToggle,
}: {
  vouchers: VoucherDto[];
  togglingId: string | null;
  onToggle: (voucher: VoucherDto) => void;
}) {
  const { sortKey, sortDir, toggleSort, sortedItems } = useTableSort(vouchers, {
    code: (v) => v.code,
    period: (v) => v.endsAt,
    status: (v) => v.isActive,
  });

  return (
    <TableContainer>
      <table className="min-w-full divide-y divide-border text-[13px]">
        <thead className="border-b border-border bg-surface">
          <tr>
            <SortableTh
              label="Kode & Nama"
              active={sortKey === "code"}
              direction={sortDir}
              onClick={() => toggleSort("code")}
            />
            <th className="px-4 py-3.5 text-left text-[13px] font-semibold text-foreground-secondary">
              Potongan
            </th>
            <th className="px-4 py-3.5 text-left text-[13px] font-semibold text-foreground-secondary">
              Syarat
            </th>
            <SortableTh
              label="Periode & Kuota"
              active={sortKey === "period"}
              direction={sortDir}
              onClick={() => toggleSort("period")}
            />
            <SortableTh
              label="Status"
              active={sortKey === "status"}
              direction={sortDir}
              onClick={() => toggleSort("status")}
            />
            <th className="px-4 py-3.5 text-right text-[13px] font-semibold text-foreground-secondary">
              Aktif
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border bg-surface">
          {sortedItems.map((v) => (
            <tr key={v.id} className="transition-colors hover:bg-surface-subtle/70">
              <td className="px-4 py-3.5 align-top">
                <div className="font-mono text-[11px] font-bold text-primary">
                  {v.code}
                </div>
                <div className="font-semibold text-foreground">{v.name}</div>
                {v.notes && (
                  <div className="mt-0.5 text-[11px] text-muted-foreground">
                    {v.notes}
                  </div>
                )}
              </td>
              <td className="px-4 py-3.5 align-top">
                <div className="font-semibold text-status-success">
                  {v.discountType === "PERCENT"
                    ? `${formatIndonesianNumber(v.discountValue, 2)}%`
                    : formatRupiah(v.discountValue)}
                </div>
                {v.maxDiscountValue && (
                  <div className="text-[11px] text-muted-foreground">
                    Maks {formatRupiah(v.maxDiscountValue)}
                  </div>
                )}
              </td>
              <td className="px-4 py-3.5 align-top text-muted-foreground">
                <div>Min. belanja {formatRupiah(v.minPurchaseAmount)}</div>
                <div className="mt-0.5 flex flex-wrap gap-1">
                  {v.requireCustomer && (
                    <Badge tone="sky">Wajib Pasien</Badge>
                  )}
                  {v.membershipCode && (
                    <Badge tone="purple">Member: {v.membershipCode}</Badge>
                  )}
                  {v.maxUsesPerCustomer && (
                    <Badge tone="amber">
                      Maks {v.maxUsesPerCustomer}x/pasien
                    </Badge>
                  )}
                </div>
              </td>
              <td className="px-4 py-3.5 align-top text-muted-foreground">
                <div className="tabular-nums">
                  {v.startsAt} s/d {v.endsAt}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                  Terpakai: {v.usedCount} / {v.quota ?? "∞"}
                </div>
              </td>
              <td className="px-4 py-3.5 align-top">
                <StatusPill active={v.isActive} />
              </td>
              <td className="px-4 py-3.5 align-top text-right">
                <div className="inline-flex items-center justify-end">
                  <Switch
                    size="sm"
                    aria-label={`Ubah status voucher ${v.name}`}
                    checked={v.isActive}
                    disabled={togglingId === v.id}
                    onCheckedChange={() => onToggle(v)}
                  />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableContainer>
  );
}
