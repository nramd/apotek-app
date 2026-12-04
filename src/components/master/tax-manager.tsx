"use client";

import { Pencil, Save, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/form-controls";
import { DecimalInput } from "@/components/ui/money-input";
import { formatIndonesianNumber } from "@/lib/currency";
import type { TaxDto } from "@/server/master/queries";
import { MasterAlerts, MasterSearchToolbar } from "./master-crud-shared";

export function TaxManager({ initialItems }: { initialItems: TaxDto[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [percentage, setPercentage] = useState("11.00");
  const [accountPathForSales, setAccountPathForSales] = useState("");
  const [accountPathForPurchase, setAccountPathForPurchase] = useState("");
  const [notes, setNotes] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? items.filter(
          (i) =>
            i.label.toLowerCase().includes(q) ||
            i.code.toLowerCase().includes(q),
        )
      : items;
  }, [items, query]);

  function startCreate() {
    setEditingId("new");
    setCode("");
    setLabel("");
    setPercentage("11.00");
    setAccountPathForSales("liability/tax/ppn_out");
    setAccountPathForPurchase("asset/tax/ppn_in");
    setNotes("");
    setIsActive(true);
    setErrorMsg(null);
    setSuccessMsg(null);
  }

  function startEdit(item: TaxDto) {
    setEditingId(item.id);
    setCode(item.code);
    setLabel(item.label);
    setPercentage(item.percentage);
    setAccountPathForSales(item.accountPathForSales ?? "");
    setAccountPathForPurchase(item.accountPathForPurchase ?? "");
    setNotes(item.notes ?? "");
    setIsActive(item.isActive);
    setErrorMsg(null);
    setSuccessMsg(null);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const isNew = editingId === "new";
      const res = await fetch(isNew ? "/api/taxes" : `/api/taxes/${editingId}`, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          label,
          percentage,
          accountPathForSales,
          accountPathForPurchase,
          notes,
          isActive,
        }),
      });
      const json = (await res.json()) as {
        data?: TaxDto;
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Gagal menyimpan data pajak.");
        return;
      }
      const saved = json.data;
      setItems((prev) =>
        isNew
          ? [...prev, saved]
          : prev.map((it) => (it.id === saved.id ? saved : it)),
      );
      setEditingId(null);
      setSuccessMsg(`Pajak "${saved.label}" tersimpan.`);
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(item: TaxDto) {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/taxes/${item.id}`, { method: "DELETE" });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal menghapus pajak.");
        return;
      }
      setItems((prev) => prev.filter((it) => it.id !== item.id));
      setSuccessMsg(`Pajak "${item.label}" dinonaktifkan.`);
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    }
  }

  return (
    <div className="space-y-4">
      <MasterAlerts errorMsg={errorMsg} successMsg={successMsg} />
      <MasterSearchToolbar
        query={query}
        onQueryChange={setQuery}
        placeholder="Cari nama atau kode pajak..."
        addLabel="Tambah Pajak"
        onAdd={startCreate}
      />

      {editingId && (
        <form onSubmit={handleSave} className="erp-card p-4 space-y-3">
          <h2 className="text-sm font-bold text-heading">
            {editingId === "new" ? "Tambah Master Pajak" : "Edit Master Pajak"}
          </h2>
          <div className="grid gap-3 md:grid-cols-4">
            <Field label="Kode Pajak" required>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.toLowerCase())}
                placeholder="ppn11"
                className="font-mono lowercase"
              />
            </Field>
            <Field label="Nama Pajak" required>
              <Input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="PPN 11%"
              />
            </Field>
            <Field label="Tarif (%)" required>
              <DecimalInput dp={2} value={percentage} onChange={setPercentage} />
            </Field>
            <div className="flex items-end pb-2">
              <Checkbox
                label="Pajak Aktif"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Akun Pajak Penjualan">
              <Input
                value={accountPathForSales}
                onChange={(e) => setAccountPathForSales(e.target.value)}
                placeholder="liability/tax/ppn_out"
                className="font-mono text-xs"
              />
            </Field>
            <Field label="Akun Pajak Pembelian">
              <Input
                value={accountPathForPurchase}
                onChange={(e) => setAccountPathForPurchase(e.target.value)}
                placeholder="asset/tax/ppn_in"
                className="font-mono text-xs"
              />
            </Field>
            <Field label="Deskripsi / Catatan">
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditingId(null)}>
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              <Save className="h-3.5 w-3.5" />
              {submitting ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </form>
      )}

      <div className="erp-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border text-xs">
            <thead className="border-b border-border/80 bg-surface text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="w-14 px-3 py-2.5 text-center">No.</th>
                <th className="px-3 py-2.5">Nama Pajak</th>
                <th className="px-3 py-2.5">Kode</th>
                <th className="px-3 py-2.5 text-right">Nilai Pajak</th>
                <th className="px-3 py-2.5">Akun PPN Jual / Beli</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((item, idx) => (
                <tr key={item.id} className="hover:bg-surface-subtle/70">
                  <td className="px-3 py-2.5 text-center font-mono text-quiet">
                    {idx + 1}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-foreground">{item.label}</div>
                    {item.notes && (
                      <p className="text-[11px] text-muted-foreground">{item.notes}</p>
                    )}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-muted-foreground">
                    {item.code}
                  </td>
                  <td className="px-3 py-2.5 text-right font-bold tabular-nums text-heading">
                    {formatIndonesianNumber(item.percentage, 2)}%
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-muted-foreground">
                    <div>Jual: {item.accountPathForSales ?? "-"}</div>
                    <div>Beli: {item.accountPathForPurchase ?? "-"}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge tone={item.isActive ? "emerald" : "slate"}>
                      {item.isActive ? "Aktif" : "Non-aktif"}
                    </Badge>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => startEdit(item)}
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(item)}
                        aria-label={`Hapus ${item.label}`}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
