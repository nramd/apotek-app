"use client";

import { PaymentChannelId } from "@prisma/client";
import { Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, StatusPill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form-controls";
import { DecimalInput } from "@/components/ui/money-input";
import { Switch } from "@/components/ui/switch";
import { TableContainer } from "@/components/ui/table-shell";
import type {
  CashAccountDto,
  PaymentMethodConfigDto,
} from "@/server/finance/dto";

export function PaymentMethodsForm({
  initialConfigs,
  accounts,
}: {
  initialConfigs: PaymentMethodConfigDto[];
  accounts: CashAccountDto[];
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialConfigs);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/settings/payment-methods", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: rows.map((r) => ({
            channelId: r.channelId,
            label: r.label,
            cashAccountId:
              r.channelId === PaymentChannelId.CREDIT ? null : r.cashAccountId,
            mdrPercent: r.mdrPercent,
            isActive: r.isActive,
            notes: r.notes,
          })),
        }),
      });
      const json = (await res.json()) as {
        data?: PaymentMethodConfigDto[];
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setFeedback({
          type: "err",
          text: json.error?.message ?? "Gagal menyimpan konfigurasi.",
        });
        return;
      }
      setRows(json.data);
      setFeedback({
        type: "ok",
        text: "Konfigurasi metode pembayaran & mapping akun kas berhasil disimpan.",
      });
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "Gagal terhubung ke server." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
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

      <TableContainer>
        <table className="min-w-full divide-y divide-border text-[13px]">
          <thead className="border-b border-border bg-surface text-left text-[13px] font-semibold text-foreground-secondary">
            <tr>
              <th className="px-4 py-3.5">Kanal Sistem</th>
              <th className="px-4 py-3.5">Label Tampilan</th>
              <th className="px-4 py-3.5">Akun Kas Tujuan</th>
              <th className="w-36 px-4 py-3.5">Biaya MDR (%)</th>
              <th className="px-4 py-3.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row, idx) => {
              const isCredit = row.channelId === PaymentChannelId.CREDIT;
              return (
                <tr key={row.channelId} className="transition-colors hover:bg-surface-subtle/60">
                  <td className="px-4 py-3.5">
                    <Badge tone="slate">{row.channelId}</Badge>
                  </td>
                  <td className="px-4 py-3.5">
                    <Input
                      value={row.label}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, label: e.target.value } : r,
                          ),
                        )
                      }
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    {isCredit ? (
                      <span className="text-[11px] italic text-muted-foreground">
                        Piutang Usaha (AR) — masuk kas saat pelunasan
                      </span>
                    ) : (
                      <Select
                        value={row.cashAccountId ?? ""}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r, i) =>
                              i === idx
                                ? { ...r, cashAccountId: e.target.value || null }
                                : r,
                            ),
                          )
                        }
                      >
                        <option value="">-- Gunakan Akun Default --</option>
                        {accounts
                          .filter((a) => a.isActive)
                          .map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name} ({a.code})
                            </option>
                          ))}
                      </Select>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <DecimalInput
                      dp={2}
                      disabled={isCredit}
                      value={row.mdrPercent}
                      onChange={(val) =>
                        setRows((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, mdrPercent: val } : r,
                          ),
                        )
                      }
                    />
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <Switch
                        size="sm"
                        aria-label={`Aktifkan kanal ${row.label}`}
                        checked={row.isActive}
                        onCheckedChange={(checked) =>
                          setRows((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, isActive: checked } : r,
                            ),
                          )
                        }
                      />
                      <StatusPill active={row.isActive} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableContainer>

      <div className="flex justify-end">
        <Button type="submit" disabled={saving}>
          <Save className="h-3.5 w-3.5" />
          {saving ? "Menyimpan..." : "Simpan Mapping Metode Pembayaran"}
        </Button>
      </div>
    </form>
  );
}
