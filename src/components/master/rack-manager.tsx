"use client";

import { Pencil, Save, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form-controls";
import type { RackLocationDto, WarehouseDto } from "@/server/master/queries";
import { MasterAlerts, MasterSearchToolbar } from "./master-crud-shared";

export function RackManager({
  initialItems,
  warehouses,
}: {
  initialItems: RackLocationDto[];
  warehouses: WarehouseDto[];
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id ?? "");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? items.filter(
          (i) =>
            i.name.toLowerCase().includes(q) ||
            i.warehouseName.toLowerCase().includes(q) ||
            i.code.toLowerCase().includes(q),
        )
      : items;
  }, [items, query]);

  function startCreate() {
    setEditingId("new");
    setWarehouseId(warehouses[0]?.id ?? "");
    setName("");
    setCode("");
    setErrorMsg(null);
    setSuccessMsg(null);
  }

  function startEdit(item: RackLocationDto) {
    setEditingId(item.id);
    setWarehouseId(item.warehouseId);
    setName(item.name);
    setCode(item.code);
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
      const res = await fetch(isNew ? "/api/racks" : `/api/racks/${editingId}`, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          warehouseId,
          name,
          ...(code.trim() ? { code: code.trim() } : {}),
        }),
      });
      const json = (await res.json()) as {
        data?: RackLocationDto;
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Gagal menyimpan rak.");
        return;
      }
      const saved = json.data;
      setItems((prev) =>
        isNew
          ? [...prev, saved]
          : prev.map((it) => (it.id === saved.id ? saved : it)),
      );
      setEditingId(null);
      setSuccessMsg(`Rak "${saved.name}" tersimpan.`);
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(item: RackLocationDto) {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/racks/${item.id}`, { method: "DELETE" });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal menghapus rak.");
        return;
      }
      setItems((prev) => prev.filter((it) => it.id !== item.id));
      setSuccessMsg(`Rak "${item.name}" dihapus.`);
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
        placeholder="Cari nama rak, kode rak, atau nama gudang..."
        addLabel="Tambah Rak"
        onAdd={startCreate}
      />

      {editingId && (
        <form onSubmit={handleSave} className="erp-card p-4 space-y-3">
          <h2 className="text-sm font-bold text-heading">
            {editingId === "new" ? "Tambah Rak Penyimpanan" : "Edit Rak Penyimpanan"}
          </h2>
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Gudang" required>
              <Select
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Nama Rak" required>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mis. Rak Sirup & Anak"
              />
            </Field>
            <Field label="Kode Rak" hint="Kosongkan untuk generate otomatis">
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="rak_sirup"
                className="font-mono"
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
                <th className="px-3 py-2.5">Nama Rak</th>
                <th className="px-3 py-2.5">Gudang</th>
                <th className="px-3 py-2.5">Kode</th>
                <th className="px-3 py-2.5 text-right">Produk</th>
                <th className="px-3 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((item, idx) => (
                <tr key={item.id} className="hover:bg-surface-subtle/70">
                  <td className="px-3 py-2.5 text-center font-mono text-quiet">
                    {idx + 1}
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-foreground">
                    {item.name}
                  </td>
                  <td className="px-3 py-2.5 text-foreground-secondary">
                    {item.warehouseName}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-muted-foreground">
                    {item.code}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                    {item.productCount}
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
                        aria-label={`Hapus ${item.name}`}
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
