"use client";

import { Pencil, Save, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form-controls";
import type { CategoryDto } from "@/server/master/queries";
import { MasterAlerts, MasterSearchToolbar } from "./master-crud-shared";

export function CategoryManager({ initialItems }: { initialItems: CategoryDto[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? items.filter((i) => i.name.toLowerCase().includes(q)) : items;
  }, [items, query]);

  function startCreate() {
    setEditingId("new");
    setName("");
    setErrorMsg(null);
    setSuccessMsg(null);
  }

  function startEdit(item: CategoryDto) {
    setEditingId(item.id);
    setName(item.name);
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
        isNew ? "/api/categories" : `/api/categories/${editingId}`,
        {
          method: isNew ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        },
      );
      const json = (await res.json()) as {
        data?: CategoryDto;
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Gagal menyimpan kategori.");
        return;
      }
      const saved = json.data;
      setItems((prev) =>
        isNew
          ? [...prev, saved].sort((a, b) => a.name.localeCompare(b.name))
          : prev.map((it) => (it.id === saved.id ? saved : it)),
      );
      setEditingId(null);
      setName("");
      setSuccessMsg(`Kategori "${saved.name}" tersimpan.`);
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(item: CategoryDto) {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/categories/${item.id}`, { method: "DELETE" });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal menghapus kategori.");
        return;
      }
      setItems((prev) => prev.filter((it) => it.id !== item.id));
      setSuccessMsg(`Kategori "${item.name}" dihapus.`);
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
        placeholder="Cari nama kategori produk..."
        addLabel="Tambah Kategori"
        onAdd={startCreate}
      />

      {editingId && (
        <form onSubmit={handleSave} className="erp-card p-4 space-y-3">
          <h2 className="text-sm font-bold text-heading">
            {editingId === "new" ? "Tambah Kategori Baru" : "Edit Kategori"}
          </h2>
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Nama Kategori" required className="min-w-0 w-full sm:min-w-[240px] sm:flex-1">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mis. Analgesik, Antibiotik, Vitamin"
              />
            </Field>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                onClick={() => setEditingId(null)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={submitting}>
                <Save className="h-3.5 w-3.5" />
                {submitting ? "Menyimpan..." : "Simpan"}
              </Button>
            </div>
          </div>
        </form>
      )}

      <div className="erp-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border text-xs">
            <thead className="border-b border-border bg-surface text-left text-[13px] font-semibold text-foreground-secondary">
              <tr>
                <th className="w-14 px-3 py-2.5 text-center">No.</th>
                <th className="px-3 py-2.5">Nama Kategori</th>
                <th className="px-3 py-2.5 text-right">Jumlah Produk</th>
                <th className="px-3 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-8 text-center text-muted-foreground">
                    Belum ada kategori produk.
                  </td>
                </tr>
              ) : (
                filtered.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-surface-subtle/70">
                    <td className="px-3 py-2.5 text-center font-mono text-quiet">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-foreground">
                      {item.name}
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
