"use client";

import { StockTransferStatus } from "@prisma/client";
import { ArrowRightLeft, CheckCircle2, Lock, Plus, Trash2, XCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { DecimalInput } from "@/components/ui/money-input";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import type {
  InventoryLotOption,
  StockTransferDto,
} from "@/server/inventory/dto";
import type { WarehouseDto } from "@/server/master/queries";

const STATUS_BADGE: Record<
  StockTransferStatus,
  { label: string; tone: "amber" | "emerald" | "rose" }
> = {
  DRAFT: { label: "Draft", tone: "amber" },
  COMPLETED: { label: "Selesai", tone: "emerald" },
  CANCELLED: { label: "Dibatalkan", tone: "rose" },
};

type TransferLine = {
  key: string;
  sourceStockLotId: string;
  packagingUnitId: string;
  qty: string;
};

export function TransferManager({
  initialItems,
  warehouses,
  defaultFromId,
  initialLots,
  todayStr,
}: {
  initialItems: StockTransferDto[];
  warehouses: WarehouseDto[];
  defaultFromId: string;
  initialLots: InventoryLotOption[];
  todayStr: string;
}) {
  const router = useRouter();
  const activeWarehouses = warehouses.filter((w) => w.isActive);
  const initialToId =
    activeWarehouses.find((w) => w.id !== defaultFromId)?.id ?? "";

  const [items, setItems] = useState(initialItems);
  const [showForm, setShowForm] = useState(false);

  const [fromWarehouseId, setFromWarehouseId] = useState(defaultFromId);
  const [toWarehouseId, setToWarehouseId] = useState(initialToId);
  const [transferDate, setTransferDate] = useState(todayStr);
  const [notes, setNotes] = useState("");
  const [lots, setLots] = useState(initialLots);
  const [loadingLots, setLoadingLots] = useState(false);

  const firstLot = initialLots[0];
  const [lines, setLines] = useState<TransferLine[]>([
    {
      key: "trf-1",
      sourceStockLotId: firstLot?.id ?? "",
      packagingUnitId:
        firstLot?.units.find((u) => u.isDefault)?.id ??
        firstLot?.units[0]?.id ??
        "",
      qty: "1",
    },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleFromChange(nextFromId: string) {
    setFromWarehouseId(nextFromId);
    if (toWarehouseId === nextFromId) {
      setToWarehouseId(
        activeWarehouses.find((w) => w.id !== nextFromId)?.id ?? "",
      );
    }
    setLoadingLots(true);
    try {
      const res = await fetch(
        `/api/inventory/lots?warehouseId=${encodeURIComponent(nextFromId)}`,
      );
      if (res.ok) {
        const json = (await res.json()) as { data?: InventoryLotOption[] };
        const nextLots = json.data ?? [];
        setLots(nextLots);
        const f = nextLots[0];
        setLines([
          {
            key: `trf-${Date.now()}`,
            sourceStockLotId: f?.id ?? "",
            packagingUnitId:
              f?.units.find((u) => u.isDefault)?.id ?? f?.units[0]?.id ?? "",
            qty: "1",
          },
        ]);
      }
    } finally {
      setLoadingLots(false);
    }
  }

  async function submitTransfer(mode: "DRAFT" | "COMPLETED") {
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/inventory/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromWarehouseId,
          toWarehouseId,
          transferDate,
          mode,
          notes,
          items: lines.map((l) => ({
            sourceStockLotId: l.sourceStockLotId,
            packagingUnitId: l.packagingUnitId,
            qty: l.qty || "0",
          })),
        }),
      });
      const json = (await res.json()) as {
        data?: StockTransferDto;
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Gagal menyimpan perpindahan stok.");
        return;
      }
      setItems((prev) => [json.data!, ...prev]);
      setShowForm(false);
      setSuccessMsg(
        mode === "COMPLETED"
          ? `Mutasi ${json.data.code} selesai dipindahkan ke ${json.data.toWarehouseName}.`
          : `Draft mutasi ${json.data.code} tersimpan.`,
      );
      await handleFromChange(fromWarehouseId);
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAction(id: string, action: "finalize" | "cancel") {
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/inventory/transfers/${id}/${action}`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        data?: StockTransferDto;
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Gagal memproses mutasi.");
        return;
      }
      setItems((prev) =>
        prev.map((it) => (it.id === json.data!.id ? json.data! : it)),
      );
      setSuccessMsg(
        action === "finalize"
          ? `Mutasi ${json.data.code} berhasil difinalisasi.`
          : `Mutasi ${json.data.code} dibatalkan.`,
      );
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

      {activeWarehouses.length < 2 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          Saat ini baru terdapat 1 gudang aktif. Tambahkan gudang kedua di{" "}
          <Link href="/master/gudang" className="font-bold underline">
            Master Gudang
          </Link>{" "}
          untuk memindahkan stok antar gudang.
        </div>
      )}

      <div className="flex justify-end">
        <Button
          disabled={activeWarehouses.length < 2}
          onClick={() => setShowForm((v) => !v)}
        >
          <ArrowRightLeft className="h-4 w-4" />
          {showForm ? "Tutup Form" : "+ Perpindahan Stok"}
        </Button>
      </div>

      {showForm && (
        <div className="erp-card p-4 space-y-4">
          <h2 className="text-sm font-bold text-heading">
            Mutasi / Perpindahan Stok Antar Gudang
          </h2>

          <div className="grid gap-3 md:grid-cols-4">
            <Field label="Gudang Asal" required>
              <Select
                value={fromWarehouseId}
                onChange={(e) => handleFromChange(e.target.value)}
              >
                {activeWarehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Gudang Tujuan" required>
              <Select
                value={toWarehouseId}
                onChange={(e) => setToWarehouseId(e.target.value)}
              >
                {activeWarehouses
                  .filter((w) => w.id !== fromWarehouseId)
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
              </Select>
            </Field>
            <Field label="Tanggal Mutasi" required>
              <Input
                type="date"
                value={transferDate}
                onChange={(e) => setTransferDate(e.target.value)}
              />
            </Field>
            <Field label="Catatan">
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Mis. Restock etalase depan"
              />
            </Field>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground-secondary">
                Daftar Batch Dipindahkan {loadingLots ? "(Memuat...)" : ""}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={lots.length === 0}
                onClick={() => {
                  const f = lots[0];
                  setLines((prev) => [
                    ...prev,
                    {
                      key: `trf-${Date.now()}-${prev.length}`,
                      sourceStockLotId: f?.id ?? "",
                      packagingUnitId:
                        f?.units.find((u) => u.isDefault)?.id ??
                        f?.units[0]?.id ??
                        "",
                      qty: "1",
                    },
                  ]);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Item
              </Button>
            </div>

            {lots.length === 0 ? (
              <p className="rounded-lg bg-surface-subtle p-3 text-xs text-muted-foreground">
                Tidak ada batch stok tersedia di gudang asal.
              </p>
            ) : (
              <div className="space-y-2">
                {lines.map((line, idx) => {
                  const lot = lots.find((l) => l.id === line.sourceStockLotId);
                  return (
                    <div
                      key={line.key}
                      className="grid gap-2 rounded-lg border border-border p-2.5 md:grid-cols-[2.2fr_140px_130px_40px]"
                    >
                      <Select
                        value={line.sourceStockLotId}
                        onChange={(e) => {
                          const nextLotId = e.target.value;
                          const nextLot = lots.find((l) => l.id === nextLotId);
                          const defUnit =
                            nextLot?.units.find((u) => u.isDefault)?.id ??
                            nextLot?.units[0]?.id ??
                            "";
                          setLines((prev) =>
                            prev.map((l, i) =>
                              i === idx
                                ? {
                                    ...l,
                                    sourceStockLotId: nextLotId,
                                    packagingUnitId: defUnit,
                                  }
                                : l,
                            ),
                          );
                        }}
                      >
                        {lots.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.productName} · Batch {l.batchCode} (ED {l.expireDate} · Sisa{" "}
                            {formatIndonesianNumber(l.qtyRemaining, 2)}{" "}
                            {l.defaultUnitLabel})
                          </option>
                        ))}
                      </Select>

                      <Select
                        value={line.packagingUnitId}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((l, i) =>
                              i === idx
                                ? { ...l, packagingUnitId: e.target.value }
                                : l,
                            ),
                          )
                        }
                      >
                        {(lot?.units ?? []).map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.label}
                          </option>
                        ))}
                      </Select>

                      <DecimalInput
                        dp={4}
                        value={line.qty}
                        onChange={(val) =>
                          setLines((prev) =>
                            prev.map((l, i) =>
                              i === idx ? { ...l, qty: val } : l,
                            ),
                          )
                        }
                      />

                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={lines.length === 1}
                        onClick={() =>
                          setLines((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Hapus baris"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => setShowForm(false)}>
              Batal
            </Button>
            <Button
              variant="secondary"
              disabled={submitting || lots.length === 0 || !toWarehouseId}
              onClick={() => submitTransfer("DRAFT")}
            >
              Simpan Draft
            </Button>
            <Button
              disabled={submitting || lots.length === 0 || !toWarehouseId}
              onClick={() => submitTransfer("COMPLETED")}
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              {submitting ? "Memproses..." : "Kirim & Finalisasi Mutasi"}
            </Button>
          </div>
        </div>
      )}

      {/* Tabel Riwayat Mutasi */}
      <div className="erp-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border text-xs">
            <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5">Kode &amp; Tanggal</th>
                <th className="px-3 py-2.5">Asal &rarr; Tujuan</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Item &amp; Batch</th>
                <th className="px-3 py-2.5 text-right">Nilai HPP</th>
                <th className="px-3 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-muted-foreground">
                    Belum ada riwayat perpindahan stok antar gudang.
                  </td>
                </tr>
              ) : (
                items.map((trf) => {
                  const st = STATUS_BADGE[trf.status];
                  return (
                    <tr key={trf.id} className="hover:bg-surface-subtle/70">
                      <td className="px-3 py-2.5">
                        <div className="font-mono font-bold text-foreground">
                          {trf.code}
                        </div>
                        <div className="text-[11px] tabular-nums text-quiet">
                          {trf.transferDate.slice(0, 10)}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-medium text-foreground">
                        {trf.fromWarehouseName} &rarr; {trf.toWarehouseName}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {trf.items
                          .map(
                            (it) =>
                              `${it.productName} (${formatIndonesianNumber(it.qty, 2)} ${it.packagingUnitLabel} · ${it.batchCode})`,
                          )
                          .join(", ")}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                        {formatRupiah(trf.totalValue)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {trf.status === StockTransferStatus.DRAFT ? (
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              size="sm"
                              disabled={submitting}
                              onClick={() => handleAction(trf.id, "finalize")}
                            >
                              <Lock className="h-3 w-3" />
                              Finalisasi
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={submitting}
                              onClick={() => handleAction(trf.id, "cancel")}
                              aria-label="Batalkan mutasi"
                            >
                              <XCircle className="h-3.5 w-3.5 text-rose-600" />
                            </Button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-quiet">
                            {trf.completedAt ? "Final" : "Batal"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
