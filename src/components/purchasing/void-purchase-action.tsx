"use client";

import { Ban } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/form-controls";

export function VoidPurchaseAction({
  invoiceId,
  invoiceCode,
}: {
  invoiceId: string;
  invoiceCode: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleVoid(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/purchasing/${invoiceId}/void`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voidedNotes: notes }),
      });

      const json = (await res.json()) as {
        error?: { message: string };
      };

      if (!res.ok) {
        setError(json.error?.message ?? "Gagal membatalkan faktur.");
        return;
      }

      setOpen(false);
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) {
    return (
      <Button variant="danger" size="sm" onClick={() => setOpen(true)}>
        <Ban className="h-3.5 w-3.5" />
        Void Faktur
      </Button>
    );
  }

  return (
    <form
      onSubmit={handleVoid}
      className="w-full rounded-lg border border-rose-200 bg-rose-50 p-4 space-y-3"
    >
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-rose-900">
          Batalkan (Void) Faktur {invoiceCode}
        </p>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setOpen(false)}
          disabled={submitting}
        >
          Tutup
        </Button>
      </div>
      <p className="text-xs text-rose-800">
        Stok batch yang belum terjual akan dikembalikan melalui mutasi{" "}
        <span className="font-mono font-semibold">PURCHASE_RETURN_OUT</span> dan
        jurnal akuntansi pembalik akan dibuat otomatis.
      </p>

      {error && (
        <p className="rounded border border-rose-300 bg-surface px-3 py-2 text-xs font-medium text-rose-700">
          {error}
        </p>
      )}

      <Field label="Alasan Pembatalan (Wajib)" required>
        <Textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Mis. Salah input nomor faktur atau harga beli..."
        />
      </Field>

      <div className="flex justify-end gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setOpen(false)}
          disabled={submitting}
        >
          Batal
        </Button>
        <Button
          type="submit"
          variant="danger"
          size="sm"
          disabled={submitting || notes.trim().length < 3}
        >
          {submitting ? "Memproses Void..." : "Konfirmasi Void Faktur"}
        </Button>
      </div>
    </form>
  );
}
