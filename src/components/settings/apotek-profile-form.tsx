"use client";

import { CheckCircle2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import type { ApotekSettingsDto } from "@/server/settings/queries";

export function ApotekProfileForm({
  initial,
}: {
  initial: ApotekSettingsDto;
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    apotekName: initial.apotekName,
    timezone: initial.timezone,
    phone: initial.phone ?? "",
    email: initial.email ?? "",
    address: initial.address ?? "",
    province: initial.province ?? "",
    regency: initial.regency ?? "",
    district: initial.district ?? "",
    village: initial.village ?? "",
    postalCode: initial.postalCode ?? "",
    operatingHours: initial.operatingHours ?? "",
    npwp: initial.npwp ?? "",
    nib: initial.nib ?? "",
    siaNumber: initial.siaNumber ?? "",
    siaExpiredAt: initial.siaExpiredAt ?? "",
    ownerName: initial.ownerName ?? "",
    ownerPhone: initial.ownerPhone ?? "",
    apjName: initial.apjName ?? "",
    apjPhone: initial.apjPhone ?? "",
    apjStraNumber: initial.apjStraNumber ?? "",
    apjSipaNumber: initial.apjSipaNumber ?? "",
    apjSipaExpiredAt: initial.apjSipaExpiredAt ?? "",
    apingName: initial.apingName ?? "",
    apingSipaNumber: initial.apingSipaNumber ?? "",
    bankName: initial.bankName ?? "",
    bankBranch: initial.bankBranch ?? "",
    bankAccountName: initial.bankAccountName ?? "",
    bankAccountNumber: initial.bankAccountNumber ?? "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  function setField<K extends keyof typeof form>(key: K, val: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: val }));
  }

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
        setErrorMsg(json.error?.message ?? "Gagal menyimpan profil apotek.");
        return;
      }
      setSavedMsg("Profil & legalitas apotek berhasil disimpan.");
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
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
          1. Informasi Dasar &amp; Alamat Outlet ({initial.apotekCode})
        </h2>
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Nama Apotek" required>
            <Input
              value={form.apotekName}
              onChange={(e) => setField("apotekName", e.target.value)}
            />
          </Field>
          <Field label="Zona Waktu">
            <Select
              value={form.timezone}
              onChange={(e) => setField("timezone", e.target.value)}
            >
              <option value="+07:00">WIB (+07:00)</option>
              <option value="+08:00">WITA (+08:00)</option>
              <option value="+09:00">WIT (+09:00)</option>
            </Select>
          </Field>
          <Field label="Jam Operasional">
            <Input
              value={form.operatingHours}
              onChange={(e) => setField("operatingHours", e.target.value)}
              placeholder="Senin - Minggu, 08:00 - 21:00"
            />
          </Field>
          <Field label="No. Telepon Outlet">
            <Input
              value={form.phone}
              onChange={(e) => setField("phone", e.target.value)}
            />
          </Field>
          <Field label="Email">
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setField("email", e.target.value)}
            />
          </Field>
          <Field label="Kode Pos">
            <Input
              value={form.postalCode}
              onChange={(e) => setField("postalCode", e.target.value)}
            />
          </Field>
        </div>

        <Field label="Alamat Lengkap">
          <Textarea
            rows={2}
            value={form.address}
            onChange={(e) => setField("address", e.target.value)}
          />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
          <Field label="Provinsi">
            <Input
              value={form.province}
              onChange={(e) => setField("province", e.target.value)}
            />
          </Field>
          <Field label="Kabupaten / Kota">
            <Input
              value={form.regency}
              onChange={(e) => setField("regency", e.target.value)}
            />
          </Field>
          <Field label="Kecamatan">
            <Input
              value={form.district}
              onChange={(e) => setField("district", e.target.value)}
            />
          </Field>
          <Field label="Kelurahan / Desa">
            <Input
              value={form.village}
              onChange={(e) => setField("village", e.target.value)}
            />
          </Field>
        </div>
      </section>

      <section className="erp-card p-4 space-y-3">
        <h2 className="text-sm font-bold text-heading">
          2. Legalitas &amp; Perizinan Apotek
        </h2>
        <div className="grid gap-3 md:grid-cols-4">
          <Field label="NPWP Usaha">
            <Input
              value={form.npwp}
              onChange={(e) => setField("npwp", e.target.value)}
              className="font-mono"
            />
          </Field>
          <Field label="Nomor Induk Berusaha (NIB)">
            <Input
              value={form.nib}
              onChange={(e) => setField("nib", e.target.value)}
              className="font-mono"
            />
          </Field>
          <Field label="No. SIA (Surat Izin Apotek)">
            <Input
              value={form.siaNumber}
              onChange={(e) => setField("siaNumber", e.target.value)}
              className="font-mono"
            />
          </Field>
          <Field label="Masa Berlaku SIA">
            <Input
              type="date"
              value={form.siaExpiredAt}
              onChange={(e) => setField("siaExpiredAt", e.target.value)}
            />
          </Field>
        </div>
      </section>

      <section className="erp-card p-4 space-y-3">
        <h2 className="text-sm font-bold text-heading">
          3. Data Pemilik, APJ &amp; Apoteker Pendamping
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Nama Pemilik / PSA">
            <Input
              value={form.ownerName}
              onChange={(e) => setField("ownerName", e.target.value)}
            />
          </Field>
          <Field label="Telepon Pemilik">
            <Input
              value={form.ownerPhone}
              onChange={(e) => setField("ownerPhone", e.target.value)}
            />
          </Field>
        </div>

        <div className="grid gap-3 md:grid-cols-5">
          <Field label="Nama APJ (Apoteker Pengelola)" className="md:col-span-2">
            <Input
              value={form.apjName}
              onChange={(e) => setField("apjName", e.target.value)}
            />
          </Field>
          <Field label="No. STRA APJ">
            <Input
              value={form.apjStraNumber}
              onChange={(e) => setField("apjStraNumber", e.target.value)}
              className="font-mono"
            />
          </Field>
          <Field label="No. SIPA APJ">
            <Input
              value={form.apjSipaNumber}
              onChange={(e) => setField("apjSipaNumber", e.target.value)}
              className="font-mono"
            />
          </Field>
          <Field label="Berlaku SIPA APJ">
            <Input
              type="date"
              value={form.apjSipaExpiredAt}
              onChange={(e) => setField("apjSipaExpiredAt", e.target.value)}
            />
          </Field>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Telepon APJ">
            <Input
              value={form.apjPhone}
              onChange={(e) => setField("apjPhone", e.target.value)}
            />
          </Field>
          <Field label="Nama Apoteker Pendamping (APING)">
            <Input
              value={form.apingName}
              onChange={(e) => setField("apingName", e.target.value)}
            />
          </Field>
          <Field label="No. SIPA APING">
            <Input
              value={form.apingSipaNumber}
              onChange={(e) => setField("apingSipaNumber", e.target.value)}
              className="font-mono"
            />
          </Field>
        </div>
      </section>

      <section className="erp-card p-4 space-y-3">
        <h2 className="text-sm font-bold text-heading">
          4. Rekening Bank Operasional
        </h2>
        <div className="grid gap-3 md:grid-cols-4">
          <Field label="Nama Bank">
            <Input
              value={form.bankName}
              onChange={(e) => setField("bankName", e.target.value)}
              placeholder="BCA / Mandiri / BRI"
            />
          </Field>
          <Field label="Cabang">
            <Input
              value={form.bankBranch}
              onChange={(e) => setField("bankBranch", e.target.value)}
            />
          </Field>
          <Field label="Atas Nama Rekening">
            <Input
              value={form.bankAccountName}
              onChange={(e) => setField("bankAccountName", e.target.value)}
            />
          </Field>
          <Field label="Nomor Rekening">
            <Input
              value={form.bankAccountNumber}
              onChange={(e) => setField("bankAccountNumber", e.target.value)}
              className="font-mono"
            />
          </Field>
        </div>
      </section>

      <div className="flex justify-end">
        <Button type="submit" disabled={submitting}>
          <Save className="h-4 w-4" />
          {submitting ? "Menyimpan..." : "Simpan Profil Apotek"}
        </Button>
      </div>
    </form>
  );
}
