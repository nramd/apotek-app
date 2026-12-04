"use client";

import { PrescriptionFileHandlingStatus } from "@prisma/client";
import { Eye, FileText, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { DecimalInput } from "@/components/ui/money-input";
import type {
  PrescriptionFileListItem,
  PrescriptionFormLookups,
} from "@/server/prescriptions/dto";

const STATUS_BADGE: Record<
  PrescriptionFileHandlingStatus,
  { label: string; tone: "amber" | "sky" | "emerald" }
> = {
  NOT_YET_REDEEMED: { label: "Belum Ditebus", tone: "amber" },
  PARTIALLY_REDEEMED: { label: "Tebus Sebagian", tone: "sky" },
  FULLY_REDEEMED: { label: "Selesai Penuh", tone: "emerald" },
};

type FileItemDraft = {
  productId: string;
  packagingUnitId: string;
  qty: string;
  text: string;
};

export function PrescriptionFileManager({
  initialFiles,
  lookups,
  todayStr,
}: {
  initialFiles: PrescriptionFileListItem[];
  lookups: PrescriptionFormLookups;
  todayStr: string;
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const firstProd = lookups.products[0];
  const firstUnit =
    firstProd?.units.find((u) => u.isDefault) ?? firstProd?.units[0];

  const [prescriptionDate, setPrescriptionDate] = useState(todayStr);
  const [iterRx, setIterRx] = useState(1);
  const [customerId, setCustomerId] = useState(lookups.customers[0]?.id ?? "");
  const [physicianId, setPhysicianId] = useState(
    lookups.physicians[0]?.id ?? "",
  );
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<FileItemDraft[]>(
    firstProd && firstUnit
      ? [
          {
            productId: firstProd.id,
            packagingUnitId: firstUnit.id,
            qty: "10",
            text: "3 x 1 sehari sesudah makan",
          },
        ]
      : [],
  );

  const productMap = useMemo(
    () => new Map(lookups.products.map((p) => [p.id, p])),
    [lookups.products],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialFiles.filter((f) => {
      if (statusFilter && f.handlingStatus !== statusFilter) return false;
      if (q) {
        return (
          f.prescriptionCode.toLowerCase().includes(q) ||
          f.customerName.toLowerCase().includes(q) ||
          f.physicianName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [initialFiles, search, statusFilter]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/prescription-files", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prescriptionDate,
          iterRx,
          customerId,
          physicianId,
          notes: notes || null,
          items: items.map((it) => ({
            productId: it.productId,
            packagingUnitId: it.packagingUnitId,
            qty: it.qty,
            text: it.text || null,
          })),
        }),
      });
      const json = (await res.json()) as {
        data?: { id: string; prescriptionCode: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setFeedback({
          type: "err",
          text: json.error?.message ?? "Gagal menyimpan berkas resep.",
        });
        return;
      }
      setShowForm(false);
      router.push(`/resep/penerimaan/${json.data.id}`);
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "Gagal terhubung ke server." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 erp-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            placeholder="Cari no. berkas, pasien, dokter..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-60"
          />
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-44"
          >
            <option value="">Semua Status</option>
            {Object.entries(STATUS_BADGE).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Select>
        </div>

        <Button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          disabled={
            lookups.customers.length === 0 ||
            lookups.physicians.length === 0 ||
            lookups.products.length === 0
          }
        >
          <Plus className="h-4 w-4" />
          {showForm ? "Tutup Form" : "Terima Berkas Resep Baru"}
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
        <form onSubmit={handleSubmit} className="erp-card p-4 space-y-4">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <FileText className="h-4 w-4 text-primary" />
            Penerimaan Berkas Resep &amp; Pengaturan Iter
          </h2>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Pasien">
              <Select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
              >
                {lookups.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.medicalRecordCode})
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Dokter Penulis Resep">
              <Select
                value={physicianId}
                onChange={(e) => setPhysicianId(e.target.value)}
              >
                {lookups.physicians.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} (SIP: {d.sip})
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tanggal Resep">
              <Input
                type="date"
                value={prescriptionDate}
                onChange={(e) => setPrescriptionDate(e.target.value)}
              />
            </Field>
            <Field label="Batas Iter (1 = tanpa iter)">
              <Input
                type="number"
                min={1}
                max={12}
                value={iterRx}
                onChange={(e) =>
                  setIterRx(
                    Math.min(12, Math.max(1, parseInt(e.target.value || "1", 10))),
                  )
                }
              />
            </Field>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-foreground-secondary">
                Daftar Obat pada Resep
              </p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  if (!firstProd || !firstUnit) return;
                  setItems((prev) => [
                    ...prev,
                    {
                      productId: firstProd.id,
                      packagingUnitId: firstUnit.id,
                      qty: "1",
                      text: "3 x 1 sehari",
                    },
                  ]);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Obat
              </Button>
            </div>
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="min-w-full divide-y divide-border text-xs">
                <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase text-muted-foreground">
                  <tr>
                    <th className="px-2.5 py-2">Produk</th>
                    <th className="px-2.5 py-2">Satuan</th>
                    <th className="px-2.5 py-2 w-28">Qty / 1x Resep</th>
                    <th className="px-2.5 py-2">Signa / Aturan Pakai</th>
                    <th className="px-2.5 py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((it, idx) => {
                    const prod = productMap.get(it.productId);
                    return (
                      <tr key={idx}>
                        <td className="px-2.5 py-2">
                          <Select
                            value={it.productId}
                            onChange={(e) => {
                              const p = productMap.get(e.target.value);
                              const u =
                                p?.units.find((x) => x.isDefault) ?? p?.units[0];
                              setItems((prev) =>
                                prev.map((row, rIdx) =>
                                  rIdx === idx
                                    ? {
                                        ...row,
                                        productId: e.target.value,
                                        packagingUnitId: u?.id ?? "",
                                      }
                                    : row,
                                ),
                              );
                            }}
                          >
                            {lookups.products.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </Select>
                        </td>
                        <td className="px-2.5 py-2">
                          <Select
                            value={it.packagingUnitId}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((row, rIdx) =>
                                  rIdx === idx
                                    ? { ...row, packagingUnitId: e.target.value }
                                    : row,
                                ),
                              )
                            }
                          >
                            {(prod?.units ?? []).map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.label}
                              </option>
                            ))}
                          </Select>
                        </td>
                        <td className="px-2.5 py-2">
                          <DecimalInput
                            dp={2}
                            value={it.qty}
                            onChange={(v) =>
                              setItems((prev) =>
                                prev.map((row, rIdx) =>
                                  rIdx === idx ? { ...row, qty: v } : row,
                                ),
                              )
                            }
                          />
                        </td>
                        <td className="px-2.5 py-2">
                          <Input
                            value={it.text}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((row, rIdx) =>
                                  rIdx === idx
                                    ? { ...row, text: e.target.value }
                                    : row,
                                ),
                              )
                            }
                          />
                        </td>
                        <td className="px-2.5 py-2 text-right">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={items.length <= 1}
                            onClick={() =>
                              setItems((prev) =>
                                prev.filter((_, rIdx) => rIdx !== idx),
                              )
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <Field label="Catatan Berkas Resep">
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
              onClick={() => setShowForm(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Menyimpan..." : "Simpan Berkas Resep"}
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto erp-card">
        <table className="min-w-full divide-y divide-border text-xs">
          <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-3 py-2.5">No. Berkas</th>
              <th className="px-3 py-2.5">Tanggal</th>
              <th className="px-3 py-2.5">Pasien &amp; Dokter</th>
              <th className="px-3 py-2.5">Iter</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5 text-right">Penebusan</th>
              <th className="px-3 py-2.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-3 py-8 text-center text-xs text-muted-foreground"
                >
                  Belum ada berkas resep yang dicatat.
                </td>
              </tr>
            ) : (
              filtered.map((f) => {
                const st = STATUS_BADGE[f.handlingStatus];
                return (
                  <tr key={f.id} className="hover:bg-surface-subtle/80">
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/resep/penerimaan/${f.id}`}
                          className="font-mono font-semibold text-foreground hover:text-heading"
                        >
                          {f.prescriptionCode}
                        </Link>
                        {f.hasSipnap && <Badge tone="purple">SIPNAP</Badge>}
                      </div>
                    </td>
                    <td className="px-3 py-2 tabular-nums text-muted-foreground">
                      {f.prescriptionDate}
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-medium text-foreground">
                        {f.customerName}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        dr. {f.physicianName}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <Badge tone={f.iterRx > 1 ? "purple" : "slate"}>
                        Iter {f.iterRx}x
                      </Badge>
                    </td>
                    <td className="px-3 py-2">
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-foreground-secondary">
                      {f.itemCount} obat · {f.prescriptionCount}x tebus
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Link
                        href={`/resep/penerimaan/${f.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground-secondary hover:bg-surface-subtle"
                      >
                        <Eye className="h-3 w-3" />
                        Detail &amp; Tebus
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
