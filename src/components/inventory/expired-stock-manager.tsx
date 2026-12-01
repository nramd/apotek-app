"use client";

import { AlertTriangle, CheckCircle2, Flame, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { DecimalInput } from "@/components/ui/money-input";
import { formatIndonesianNumber, formatRupiah } from "@/lib/currency";
import type {
  ExpiredDisposalDto,
  ExpiringLotRow,
} from "@/server/inventory/dto";
import type { WarehouseDto } from "@/server/master/queries";

export function ExpiredStockManager({
  initialLots,
  initialDisposals,
  warehouses,
}: {
  initialLots: ExpiringLotRow[];
  initialDisposals: ExpiredDisposalDto[];
  warehouses: WarehouseDto[];
}) {
  const router = useRouter();
  const [lots, setLots] = useState(initialLots);
  const [disposals, setDisposals] = useState(initialDisposals);
  const [tab, setTab] = useState<"lots" | "history">("lots");
  const [warehouseId, setWarehouseId] = useState("");
  const [horizon, setHorizon] = useState<"all" | "expired" | "30" | "90" | "180">("180");
  const [q, setQ] = useState("");

  // Modal / form pemusnahan
  const [selectedLot, setSelectedLot] = useState<ExpiringLotRow | null>(null);
  const [qtyDisposed, setQtyDisposed] = useState("");
  const [method, setMethod] = useState("Pemusnahan B3 / Pihak Ketiga");
  const [witnessName, setWitnessName] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const filteredLots = useMemo(() => {
    const query = q.trim().toLowerCase();
    return lots.filter((l) => {
      if (warehouseId && l.warehouseId !== warehouseId) return false;
      if (horizon === "expired" && l.daysLeft > 0) return false;
      if (horizon === "30" && l.daysLeft > 30) return false;
      if (horizon === "90" && l.daysLeft > 90) return false;
      if (horizon === "180" && l.daysLeft > 180) return false;
      if (
        query &&
        !l.productName.toLowerCase().includes(query) &&
        !l.batchCode.toLowerCase().includes(query) &&
        !(l.sku?.toLowerCase().includes(query) ?? false)
      ) {
        return false;
      }
      return true;
    });
  }, [lots, warehouseId, horizon, q]);

  function openDisposeForm(lot: ExpiringLotRow) {
    setSelectedLot(lot);
    setQtyDisposed(lot.qtyRemaining);
    setMethod("Pemusnahan B3 / Pihak Ketiga");
    setWitnessName("");
    setNotes("");
    setErrorMsg(null);
    setSuccessMsg(null);
  }

  async function handleDisposeSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedLot) return;
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/inventory/disposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stockLotId: selectedLot.id,
          qtyDisposed,
          method,
          witnessName,
          notes,
        }),
      });
      const json = (await res.json()) as {
        data?: ExpiredDisposalDto;
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Gagal memusnahkan stok batch.");
        return;
      }

      const created = json.data;
      setDisposals((prev) => [created, ...prev]);

      // Refresh lots from API so stock balance reflects immediately
      const reloadRes = await fetch("/api/inventory/disposals");
      if (reloadRes.ok) {
        const reloaded = (await reloadRes.json()) as {
          data?: { lots: ExpiringLotRow[]; disposals: ExpiredDisposalDto[] };
        };
        if (reloaded.data) {
          setLots(reloaded.data.lots);
          setDisposals(reloaded.data.disposals);
        }
      }

      setSelectedLot(null);
      setSuccessMsg(
        `Pemusnahan ${created.code} berhasil dicatat (${formatIndonesianNumber(created.qtyDisposed, 2)} ${created.unitLabel}).`,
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

      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab("lots")}
          className={`-mb-px cursor-pointer border-b-2 px-4 py-2 text-xs font-semibold transition-colors ${
            tab === "lots"
              ? "border-primary text-primary"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Batch Mendekati / Lewat ED ({lots.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("history")}
          className={`-mb-px cursor-pointer border-b-2 px-4 py-2 text-xs font-semibold transition-colors ${
            tab === "history"
              ? "border-primary text-primary"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Riwayat Pemusnahan ({disposals.length})
        </button>
      </div>

      {tab === "lots" ? (
        <>
          <div className="erp-card flex flex-wrap items-center gap-2 p-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari nama produk, SKU, atau nomor batch..."
                className="pl-8"
              />
            </div>

            <Select
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
              className="w-44"
            >
              <option value="">Semua Gudang</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </Select>

            <Select
              value={horizon}
              onChange={(e) =>
                setHorizon(e.target.value as typeof horizon)
              }
              className="w-48"
            >
              <option value="expired">Sudah Kedaluwarsa (&le; 0h)</option>
              <option value="30">ED &le; 30 Hari</option>
              <option value="90">ED &le; 90 Hari</option>
              <option value="180">ED &le; 180 Hari</option>
              <option value="all">Semua Batch Aktif</option>
            </Select>
          </div>

          {selectedLot && (
            <form
              onSubmit={handleDisposeSubmit}
              className="erp-card border-rose-200 bg-rose-50/30 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-100 pb-2">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-900">
                  <AlertTriangle className="h-4 w-4 text-rose-600" />
                  <span>
                    Pemusnahan Batch ED: {selectedLot.productName} (Batch{" "}
                    {selectedLot.batchCode} · ED {selectedLot.expireDate})
                  </span>
                </div>
                <span className="text-xs text-slate-600">
                  Sisa: {formatIndonesianNumber(selectedLot.qtyRemaining, 2)}{" "}
                  {selectedLot.unitLabel}
                </span>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <Field label={`Qty Dimusnahkan (${selectedLot.unitLabel})`} required>
                  <DecimalInput
                    dp={4}
                    value={qtyDisposed}
                    onChange={setQtyDisposed}
                  />
                </Field>
                <Field label="Metode Pemusnahan" required>
                  <Input
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                  />
                </Field>
                <Field label="Saksi / Petugas Berita Acara">
                  <Input
                    value={witnessName}
                    onChange={(e) => setWitnessName(e.target.value)}
                    placeholder="Nama apoteker / saksi Dinkes"
                  />
                </Field>
              </div>

              <Field label="Catatan Berita Acara">
                <Textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </Field>

              <div className="flex justify-end gap-2">
                <Button
                  variant="secondary"
                  onClick={() => setSelectedLot(null)}
                >
                  Batal
                </Button>
                <Button type="submit" variant="danger" disabled={submitting}>
                  <Flame className="h-3.5 w-3.5" />
                  {submitting ? "Memproses..." : "Musnahkan Stok"}
                </Button>
              </div>
            </form>
          )}

          <div className="erp-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-xs">
                <thead className="border-b border-slate-200/80 bg-white text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5">Produk &amp; SKU</th>
                    <th className="px-3 py-2.5">Gudang &amp; Rak</th>
                    <th className="px-3 py-2.5">No. Batch</th>
                    <th className="px-3 py-2.5">Tgl Kadaluarsa</th>
                    <th className="px-3 py-2.5 text-right">Sisa Stok</th>
                    <th className="px-3 py-2.5 text-right">Nilai HPP</th>
                    <th className="px-3 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLots.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-3 py-8 text-center text-slate-500"
                      >
                        Tidak ada batch aktif pada rentang filter ini.
                      </td>
                    </tr>
                  ) : (
                    filteredLots.map((lot) => (
                      <tr key={lot.id} className="hover:bg-surface-subtle/70">
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900">
                            {lot.productName}
                          </div>
                          <div className="font-mono text-[11px] text-slate-400">
                            {lot.sku ?? "-"}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          <div>{lot.warehouseName}</div>
                          {lot.rackName && (
                            <div className="text-[11px] text-slate-400">
                              {lot.rackName}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-mono font-semibold text-slate-800">
                          {lot.batchCode}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums">
                          <Badge
                            tone={
                              lot.daysLeft <= 0
                                ? "rose"
                                : lot.daysLeft <= 90
                                  ? "amber"
                                  : "slate"
                            }
                          >
                            {lot.expireDate} ({lot.daysLeft}h)
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                          {formatIndonesianNumber(lot.qtyRemaining, 2)}{" "}
                          {lot.unitLabel}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                          {formatRupiah(lot.stockValue)}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => openDisposeForm(lot)}
                          >
                            <Flame className="h-3 w-3" />
                            Musnahkan
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="erp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-xs">
              <thead className="border-b border-slate-200/80 bg-white text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Kode &amp; Tanggal</th>
                  <th className="px-3 py-2.5">Produk &amp; Batch</th>
                  <th className="px-3 py-2.5">Gudang</th>
                  <th className="px-3 py-2.5 text-right">Qty Dimusnahkan</th>
                  <th className="px-3 py-2.5 text-right">Nilai Kerugian</th>
                  <th className="px-3 py-2.5">Metode &amp; Saksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {disposals.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-3 py-8 text-center text-slate-500"
                    >
                      Belum ada riwayat pemusnahan stok kedaluwarsa.
                    </td>
                  </tr>
                ) : (
                  disposals.map((d) => (
                    <tr key={d.id} className="hover:bg-surface-subtle/70">
                      <td className="px-3 py-2.5">
                        <div className="font-mono font-bold text-slate-900">
                          {d.code}
                        </div>
                        <div className="text-[11px] tabular-nums text-slate-400">
                          {new Intl.DateTimeFormat("id-ID", {
                            dateStyle: "short",
                            timeStyle: "short",
                            timeZone: "Asia/Jakarta",
                          }).format(new Date(d.disposedAt))}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900">
                          {d.productName}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {d.batchCode} · ED {d.expireDate}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {d.warehouseName}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                        {formatIndonesianNumber(d.qtyDisposed, 2)} {d.unitLabel}
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold tabular-nums text-rose-700">
                        {formatRupiah(d.totalLossValue)}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        <div>{d.method}</div>
                        {d.witnessName && (
                          <div className="text-[11px] text-slate-400">
                            Saksi: {d.witnessName}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
