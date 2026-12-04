"use client";

import { StockOpnameStatus } from "@prisma/client";
import { ClipboardCheck, Eye, PlayCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { formatRupiah } from "@/lib/currency";
import type { StockOpnameListItem } from "@/server/inventory/dto";
import type { RackLocationDto, WarehouseDto } from "@/server/master/queries";

const STATUS_BADGE: Record<
  StockOpnameStatus,
  { label: string; tone: "amber" | "emerald" | "rose" }
> = {
  DRAFT: { label: "Draft (Proses Hitung)", tone: "amber" },
  COMPLETED: { label: "Selesai (Final)", tone: "emerald" },
  CANCELLED: { label: "Dibatalkan", tone: "rose" },
};

export function OpnameListManager({
  initialItems,
  warehouses,
  racks,
}: {
  initialItems: StockOpnameListItem[];
  warehouses: WarehouseDto[];
  racks: RackLocationDto[];
}) {
  const router = useRouter();
  const [warehouseId, setWarehouseId] = useState(
    warehouses.find((w) => w.isDefault)?.id ?? warehouses[0]?.id ?? "",
  );
  const [rackLocationId, setRackLocationId] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredRacks = useMemo(
    () => racks.filter((r) => r.warehouseId === warehouseId),
    [racks, warehouseId],
  );

  async function handleCreateOpname(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/inventory/opname", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          warehouseId,
          rackLocationId: rackLocationId || null,
          notes,
        }),
      });
      const json = (await res.json()) as {
        data?: { id: string };
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Gagal membuat sesi stok opname.");
        return;
      }
      router.push(`/persediaan/opname/${json.data.id}`);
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

      <form onSubmit={handleCreateOpname} className="erp-card p-4 space-y-3">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-bold text-heading">
            Mulai Stok Opname Baru
          </h2>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Gudang Target" required>
            <Select
              value={warehouseId}
              onChange={(e) => {
                setWarehouseId(e.target.value);
                setRackLocationId("");
              }}
            >
              {warehouses
                .filter((w) => w.isActive)
                .map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
            </Select>
          </Field>

          <Field label="Filter Rak (Opsional)">
            <Select
              value={rackLocationId}
              onChange={(e) => setRackLocationId(e.target.value)}
            >
              <option value="">Semua Rak di Gudang Ini</option>
              {filteredRacks.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Catatan Opname">
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Mis. Opname Akhir Bulan Desember"
            />
          </Field>
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={submitting}>
            <PlayCircle className="h-4 w-4" />
            {submitting ? "Menyiapkan Batch..." : "Mulai Opname Baru"}
          </Button>
        </div>
      </form>

      <div className="erp-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border text-xs">
            <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5">Kode Opname</th>
                <th className="px-3 py-2.5">Gudang &amp; Rak</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Jumlah Batch</th>
                <th className="px-3 py-2.5 text-right">Total Selisih (Rp)</th>
                <th className="px-3 py-2.5">Tanggal</th>
                <th className="px-3 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {initialItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-muted-foreground">
                    Belum ada riwayat stok opname. Klik Mulai Opname Baru di atas.
                  </td>
                </tr>
              ) : (
                initialItems.map((item) => {
                  const st = STATUS_BADGE[item.status];
                  return (
                    <tr key={item.id} className="hover:bg-surface-subtle/70">
                      <td className="px-3 py-2.5 font-mono font-bold text-heading">
                        <Link
                          href={`/persediaan/opname/${item.id}`}
                          className="hover:underline"
                        >
                          {item.code}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 text-foreground-secondary">
                        <div>{item.warehouseName}</div>
                        {item.rackName && (
                          <div className="text-[11px] text-quiet">
                            {item.rackName}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {item.itemCount}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                        {formatRupiah(item.totalDiffValue)}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums text-muted-foreground">
                        {new Intl.DateTimeFormat("id-ID", {
                          dateStyle: "short",
                          timeStyle: "short",
                          timeZone: "Asia/Jakarta",
                        }).format(new Date(item.createdAt))}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <Link
                          href={`/persediaan/opname/${item.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground-secondary hover:bg-surface-subtle"
                        >
                          <Eye className="h-3 w-3" />
                          {item.status === StockOpnameStatus.DRAFT
                            ? "Lanjutkan Hitung"
                            : "Detail"}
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
    </div>
  );
}
