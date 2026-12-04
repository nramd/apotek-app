"use client";

import { Pencil, Save, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/form-controls";
import type { WarehouseDto } from "@/server/master/queries";
import { MasterAlerts, MasterSearchToolbar } from "./master-crud-shared";

export function WarehouseManager({
  initialItems,
}: {
  initialItems: WarehouseDto[];
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [isDefault, setIsDefault] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? items.filter(
          (i) =>
            i.name.toLowerCase().includes(q) ||
            (i.code?.toLowerCase().includes(q) ?? false),
        )
      : items;
  }, [items, query]);

  function startCreate() {
    setEditingId("new");
    setCode("");
    setName("");
    setIsDefault(false);
    setIsActive(true);
    setErrorMsg(null);
    setSuccessMsg(null);
  }

  function startEdit(item: WarehouseDto) {
    setEditingId(item.id);
    setCode(item.code ?? "");
    setName(item.name);
    setIsDefault(item.isDefault);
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
      const res = await fetch(
        isNew ? "/api/warehouses" : `/api/warehouses/${editingId}`,
        {
          method: isNew ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, name, isDefault, isActive }),
        },
      );
      const json = (await res.json()) as {
        data?: WarehouseDto;
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Gagal menyimpan gudang.");
        return;
      }
      const saved = json.data;
      setItems((prev) => {
        const next = isNew
          ? [...prev, saved]
          : prev.map((it) => (it.id === saved.id ? saved : it));
        return next.map((it) =>
          saved.isDefault && it.id !== saved.id ? { ...it, isDefault: false } : it,
        );
      });
      setEditingId(null);
      setSuccessMsg(`Gudang "${saved.name}" tersimpan.`);
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(item: WarehouseDto) {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/warehouses/${item.id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal menghapus gudang.");
        return;
      }
      setItems((prev) => prev.filter((it) => it.id !== item.id));
      setSuccessMsg(`Gudang "${item.name}" dihapus.`);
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
        placeholder="Cari nama atau kode gudang..."
        addLabel="Tambah Gudang"
        onAdd={startCreate}
      />

      {editingId && (
        <form onSubmit={handleSave} className="erp-card p-4 space-y-3">
          <h2 className="text-sm font-bold text-heading">
            {editingId === "new" ? "Tambah Gudang Baru" : "Edit Gudang"}
          </h2>
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Kode Gudang">
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="GDG-02"
                className="font-mono uppercase"
              />
            </Field>
            <Field label="Nama Gudang" required className="md:col-span-2">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mis. Gudang Utama / Gudang Depan"
              />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-5 pt-1">
            <Checkbox
              label="Jadikan Gudang Default"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
            />
            <Checkbox
              label="Status Aktif"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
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
                <th className="px-3 py-2.5">Kode</th>
                <th className="px-3 py-2.5">Nama Gudang</th>
                <th className="px-3 py-2.5 text-right">Rak</th>
                <th className="px-3 py-2.5 text-right">Batch Aktif</th>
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
                  <td className="px-3 py-2.5 font-mono text-muted-foreground">
                    {item.code ?? "-"}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2 font-semibold text-foreground">
                      <span>{item.name}</span>
                      {item.isDefault && <Badge tone="sky">Default</Badge>}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                    {item.rackCount}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                    {item.activeLotCount}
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
