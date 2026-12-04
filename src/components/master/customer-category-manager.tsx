"use client";

import { Pencil, Save, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/form-controls";
import { DecimalInput } from "@/components/ui/money-input";
import { formatIndonesianNumber } from "@/lib/currency";
import type { CustomerCategoryDto } from "@/server/master/queries";
import { MasterAlerts, MasterSearchToolbar } from "./master-crud-shared";

export function CustomerCategoryManager({
  initialItems,
}: {
  initialItems: CustomerCategoryDto[];
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [defaultDiscountPercent, setDefaultDiscountPercent] = useState("0");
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
            i.name.toLowerCase().includes(q) || i.code.toLowerCase().includes(q),
        )
      : items;
  }, [items, query]);

  function startCreate() {
    setEditingId("new");
    setCode("");
    setName("");
    setDefaultDiscountPercent("0");
    setNotes("");
    setIsActive(true);
    setErrorMsg(null);
    setSuccessMsg(null);
  }

  function startEdit(item: CustomerCategoryDto) {
    setEditingId(item.id);
    setCode(item.code);
    setName(item.name);
    setDefaultDiscountPercent(item.defaultDiscountPercent);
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
      const res = await fetch(
        isNew
          ? "/api/customer-categories"
          : `/api/customer-categories/${editingId}`,
        {
          method: isNew ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code,
            name,
            defaultDiscountPercent,
            notes,
            isActive,
          }),
        },
      );
      const json = (await res.json()) as {
        data?: CustomerCategoryDto;
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Gagal menyimpan kategori pelanggan.");
        return;
      }
      const saved = json.data;
      setItems((prev) =>
        isNew
          ? [...prev, saved].sort((a, b) => a.name.localeCompare(b.name))
          : prev.map((it) => (it.id === saved.id ? saved : it)),
      );
      setEditingId(null);
      setSuccessMsg(`Kategori pelanggan "${saved.name}" tersimpan.`);
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(item: CustomerCategoryDto) {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/customer-categories/${item.id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal menghapus kategori pelanggan.");
        return;
      }
      setItems((prev) => prev.filter((it) => it.id !== item.id));
      setSuccessMsg(`Kategori pelanggan "${item.name}" dihapus.`);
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
        placeholder="Cari kode atau nama kategori pelanggan..."
        addLabel="Tambah Kategori Pelanggan"
        onAdd={startCreate}
      />

      {editingId && (
        <form onSubmit={handleSave} className="erp-card p-4 space-y-3">
          <h2 className="text-sm font-bold text-heading">
            {editingId === "new"
              ? "Tambah Kategori Pelanggan"
              : "Edit Kategori Pelanggan"}
          </h2>
          <div className="grid gap-3 md:grid-cols-4">
            <Field label="Kode Tier" required>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="MEMBER / VIP"
                className="font-mono uppercase"
              />
            </Field>
            <Field label="Nama Kategori" required>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Member Apotek"
              />
            </Field>
            <Field label="Diskon Default (%)">
              <DecimalInput
                dp={2}
                value={defaultDiscountPercent}
                onChange={setDefaultDiscountPercent}
              />
            </Field>
            <div className="flex items-end pb-2">
              <Checkbox
                label="Kategori Aktif"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
            </div>
          </div>
          <Field label="Catatan">
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Keterangan tier harga atau benefit..."
            />
          </Field>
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
                <th className="px-3 py-2.5">Kode Tier</th>
                <th className="px-3 py-2.5">Nama Kategori</th>
                <th className="px-3 py-2.5 text-right">Diskon Default</th>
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
                  <td className="px-3 py-2.5 font-mono font-bold text-heading">
                    {item.code}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-foreground">{item.name}</div>
                    {item.notes && (
                      <p className="text-[11px] text-muted-foreground">{item.notes}</p>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                    {formatIndonesianNumber(item.defaultDiscountPercent, 2)}%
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
