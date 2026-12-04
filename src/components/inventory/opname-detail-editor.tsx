"use client";

import { StockOpnameStatus } from "@prisma/client";
import { CheckCircle2, Lock, Save, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form-controls";
import { DecimalInput } from "@/components/ui/money-input";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import { D, roundMoney, roundQty } from "@/lib/decimal";
import type { StockOpnameDetail } from "@/server/inventory/dto";

export function OpnameDetailEditor({
  initial,
}: {
  initial: StockOpnameDetail;
}) {
  const router = useRouter();
  const isDraft = initial.status === StockOpnameStatus.DRAFT;

  const [notes, setNotes] = useState(initial.notes ?? "");
  const [rows, setRows] = useState(
    initial.items.map((it) => ({
      ...it,
      physicalQtyInput: it.physicalQty,
      noteInput: it.notes ?? "",
    })),
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const liveRows = rows.map((r) => {
    const physical = roundQty(D(r.physicalQtyInput || "0"));
    const diffQty = roundQty(physical.sub(D(r.systemQty)));
    const diffValue = roundMoney(diffQty.mul(D(r.unitCost)));
    return { ...r, diffQty, diffValue };
  });

  const liveTotalDiffValue = liveRows.reduce(
    (sum, r) => roundMoney(sum.add(r.diffValue)),
    D(0),
  );

  async function saveDraft(): Promise<boolean> {
    setErrorMsg(null);
    setSuccessMsg(null);
    const res = await fetch(`/api/inventory/opname/${initial.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        notes,
        items: rows.map((r) => ({
          id: r.id,
          physicalQty: r.physicalQtyInput || "0",
          notes: r.noteInput,
        })),
      }),
    });
    const json = (await res.json()) as {
      error?: { message: string };
    };
    if (!res.ok) {
      setErrorMsg(json.error?.message ?? "Gagal menyimpan draft opname.");
      return false;
    }
    return true;
  }

  async function handleSaveClick() {
    setSubmitting(true);
    try {
      const ok = await saveDraft();
      if (ok) {
        setSuccessMsg("Draft hasil hitung opname berhasil disimpan.");
        router.refresh();
      }
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleFinalizeClick() {
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const saved = await saveDraft();
      if (!saved) return;

      const res = await fetch(`/api/inventory/opname/${initial.id}/finalize`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        error?: { message: string };
      };
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal memfinalisasi stok opname.");
        return;
      }
      setSuccessMsg(
        "Stok opname telah difinalisasi. Saldo batch dan ledger penyesuaian diperbarui.",
      );
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelClick() {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/inventory/opname/${initial.id}/cancel`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        error?: { message: string };
      };
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal membatalkan opname.");
        return;
      }
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-primary" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="erp-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-base font-bold text-heading">
                {initial.code}
              </span>
              <Badge
                tone={
                  initial.status === StockOpnameStatus.COMPLETED
                    ? "emerald"
                    : initial.status === StockOpnameStatus.CANCELLED
                      ? "rose"
                      : "amber"
                }
              >
                {initial.status}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Gudang: <span className="font-semibold">{initial.warehouseName}</span>
              {initial.rackName ? ` · Rak: ${initial.rackName}` : ""} ·{" "}
              {rows.length} batch
            </p>
          </div>

          <div className="text-right">
            <p className="text-[11px] text-muted-foreground">Estimasi Total Selisih HPP</p>
            <p
              className={`text-xl font-bold tabular-nums ${
                liveTotalDiffValue.gt(0)
                  ? "text-primary"
                  : liveTotalDiffValue.lt(0)
                    ? "text-rose-700"
                    : "text-foreground"
              }`}
            >
              {liveTotalDiffValue.gt(0) ? "+" : ""}
              {formatRupiah(liveTotalDiffValue.toFixed(2))}
            </p>
          </div>
        </div>

        <div className="mt-3">
          <Field label="Catatan Opname">
            <Textarea
              rows={2}
              disabled={!isDraft}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
        </div>
      </div>

      <div className="erp-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border text-xs">
            <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5">Produk &amp; Batch</th>
                <th className="px-3 py-2.5">ED</th>
                <th className="px-3 py-2.5 text-right">Stok Sistem</th>
                <th className="w-36 px-3 py-2.5 text-right">Stok Fisik</th>
                <th className="px-3 py-2.5 text-right">Selisih Qty</th>
                <th className="px-3 py-2.5 text-right">Selisih Nilai</th>
                <th className="px-3 py-2.5">Catatan Item</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {liveRows.map((row, idx) => (
                <tr key={row.id} className="hover:bg-surface-subtle/60">
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-foreground">
                      {row.productName}
                    </div>
                    <div className="font-mono text-[11px] text-muted-foreground">
                      {row.batchCode} ({row.unitLabel})
                    </div>
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums text-muted-foreground">
                    {row.expireDate}
                  </td>
                  <td className="px-3 py-2.5 text-right font-medium tabular-nums text-foreground-secondary">
                    {formatIndonesianNumber(row.systemQty, 2)} {row.unitLabel}
                  </td>
                  <td className="px-3 py-2">
                    <DecimalInput
                      dp={4}
                      disabled={!isDraft}
                      value={row.physicalQtyInput}
                      onChange={(val) =>
                        setRows((prev) =>
                          prev.map((it, i) =>
                            i === idx ? { ...it, physicalQtyInput: val } : it,
                          ),
                        )
                      }
                    />
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-bold tabular-nums ${
                      row.diffQty.gt(0)
                        ? "text-primary"
                        : row.diffQty.lt(0)
                          ? "text-rose-700"
                          : "text-muted-foreground"
                    }`}
                  >
                    {row.diffQty.gt(0) ? "+" : ""}
                    {formatIndonesianNumber(row.diffQty.toFixed(4), 2)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-foreground">
                    {formatRupiah(row.diffValue.toFixed(2))}
                  </td>
                  <td className="min-w-[160px] px-3 py-2">
                    <Input
                      disabled={!isDraft}
                      value={row.noteInput}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((it, i) =>
                            i === idx ? { ...it, noteInput: e.target.value } : it,
                          ),
                        )
                      }
                      placeholder="Catatan..."
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {isDraft && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            variant="danger"
            disabled={submitting}
            onClick={handleCancelClick}
          >
            <XCircle className="h-4 w-4" />
            Batalkan Opname
          </Button>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              disabled={submitting}
              onClick={handleSaveClick}
            >
              <Save className="h-4 w-4" />
              Simpan Draft Hitung
            </Button>
            <Button disabled={submitting} onClick={handleFinalizeClick}>
              <Lock className="h-4 w-4" />
              {submitting ? "Memfinalisasi..." : "Finalisasi & Sesuaikan Stok"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
