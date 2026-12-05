"use client";

import { CheckCircle2, Printer, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Field,
  Input,
  Select,
  Textarea,
} from "@/components/ui/form-controls";
import { Switch } from "@/components/ui/switch";
import type { ApotekSettingsDto } from "@/server/settings/queries";

export function SystemConfigForm({
  initial,
}: {
  initial: ApotekSettingsDto;
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    enablePkp: initial.enablePkp,
    hideVoidedByDefault: initial.hideVoidedByDefault,
    closingBookDate: initial.closingBookDate ?? "",
    saleCodePrefix: initial.saleCodePrefix,
    purchaseCodePrefix: initial.purchaseCodePrefix,
    receiptPaperSize: initial.receiptPaperSize,
    receiptHeader: initial.receiptHeader ?? "",
    receiptFooter: initial.receiptFooter ?? "",
    etiquetteFooter: initial.etiquetteFooter ?? "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/settings/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = (await res.json()) as {
        error?: { message: string };
      };
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal menyimpan konfigurasi sistem.");
        return;
      }
      setSavedMsg("Konfigurasi sistem berhasil disimpan.");
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
      <div className="space-y-5">
        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
            {errorMsg}
          </div>
        )}
        {savedMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 text-primary" />
            <span>{savedMsg}</span>
          </div>
        )}

        <section className="erp-card p-4 space-y-3">
          <h2 className="text-sm font-bold text-heading">
            1. Transaksi, Pajak &amp; Penomoran Dokumen
          </h2>
          <div className="space-y-3 pt-1">
            <Switch
              label="Aktifkan Status PKP (Pengusaha Kena Pajak)"
              checked={form.enablePkp}
              onCheckedChange={(checked) =>
                setForm((p) => ({ ...p, enablePkp: checked }))
              }
            />
            <div>
              <Switch
                label="Sembunyikan transaksi VOID secara default di daftar"
                checked={form.hideVoidedByDefault}
                onCheckedChange={(checked) =>
                  setForm((p) => ({ ...p, hideVoidedByDefault: checked }))
                }
              />
            </div>
          </div>

          <div className="grid gap-3 pt-2 sm:grid-cols-3">
            <Field label="Tanggal Tutup Buku">
              <Input
                type="date"
                value={form.closingBookDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, closingBookDate: e.target.value }))
                }
              />
            </Field>
            <Field label="Prefiks Kode Penjualan" hint="Default: SIN">
              <Input
                value={form.saleCodePrefix}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    saleCodePrefix: e.target.value.toUpperCase(),
                  }))
                }
                className="font-mono uppercase"
              />
            </Field>
            <Field label="Prefiks Kode Pembelian" hint="Default: PIN">
              <Input
                value={form.purchaseCodePrefix}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    purchaseCodePrefix: e.target.value.toUpperCase(),
                  }))
                }
                className="font-mono uppercase"
              />
            </Field>
          </div>
        </section>

        <section className="erp-card p-4 space-y-3">
          <h2 className="text-sm font-bold text-heading">
            2. Pengaturan Struk Kasir &amp; Etiket Obat
          </h2>
          <Field label="Ukuran Kertas Printer Thermal">
            <Select
              value={form.receiptPaperSize}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  receiptPaperSize: e.target.value === "58mm" ? "58mm" : "80mm",
                }))
              }
              className="w-48"
            >
              <option value="80mm">Thermal 80mm (Standar)</option>
              <option value="58mm">Thermal 58mm (Mini)</option>
            </Select>
          </Field>

          <Field label="Header Struk Kasir">
            <Textarea
              rows={2}
              value={form.receiptHeader}
              onChange={(e) =>
                setForm((p) => ({ ...p, receiptHeader: e.target.value }))
              }
              placeholder="Nama Apotek & alamat singkat di bagian atas struk"
            />
          </Field>

          <Field label="Footer Struk Kasir">
            <Textarea
              rows={3}
              value={form.receiptFooter}
              onChange={(e) =>
                setForm((p) => ({ ...p, receiptFooter: e.target.value }))
              }
              placeholder="Ucapan terima kasih atau syarat penukaran barang"
            />
          </Field>

          <Field label="Catatan Bawah Etiket Obat">
            <Textarea
              rows={2}
              value={form.etiquetteFooter}
              onChange={(e) =>
                setForm((p) => ({ ...p, etiquetteFooter: e.target.value }))
              }
              placeholder="Mis. Semoga lekas sembuh — Simpan di tempat sejuk & kering"
            />
          </Field>
        </section>

        <div className="flex justify-end">
          <Button type="submit" disabled={submitting}>
            <Save className="h-4 w-4" />
            {submitting ? "Menyimpan..." : "Simpan Konfigurasi"}
          </Button>
        </div>
      </div>

      {/* Preview Struk Thermal Mini */}
      <aside className="space-y-3">
        <div className="erp-card p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold text-heading">
            <Printer className="h-4 w-4 text-primary" />
            <span>Pratinjau Struk ({form.receiptPaperSize})</span>
          </div>

          <div
            className={`mx-auto rounded-lg border border-dashed border-border-strong bg-surface p-4 font-mono text-[11px] leading-relaxed text-foreground ${
              form.receiptPaperSize === "58mm" ? "max-w-[235px]" : "max-w-[310px]"
            }`}
          >
            <div className="whitespace-pre-line text-center font-bold">
              {form.receiptHeader || initial.apotekName}
            </div>
            {initial.apjName && (
              <p className="text-center text-[10px] text-muted-foreground">
                APJ: {initial.apjName}
              </p>
            )}
            <div className="my-2 border-t border-dashed border-border-strong" />
            <p>No: {form.saleCodePrefix}-261201-001</p>
            <p>Status: {form.enablePkp ? "PKP" : "Non-PKP"}</p>
            <div className="my-2 border-t border-dashed border-border-strong" />
            <div className="flex justify-between">
              <span>Paracetamol 500mg (2x)</span>
              <span>Rp 5.000</span>
            </div>
            <div className="my-2 border-t border-dashed border-border-strong" />
            <div className="flex justify-between font-bold">
              <span>TOTAL</span>
              <span>Rp 5.000</span>
            </div>
            <div className="my-2 border-t border-dashed border-border-strong" />
            <p className="whitespace-pre-line text-center text-[10px] text-muted-foreground">
              {form.receiptFooter || "Terima kasih atas kunjungan Anda."}
            </p>
          </div>
        </div>
      </aside>
    </form>
  );
}
