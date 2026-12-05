"use client";

import { CheckCircle2, KeyRound, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form-controls";

export function ChangePasswordForm({
  userEmail,
  userName,
  userRole,
}: {
  userEmail: string;
  userName: string;
  userRole: string;
}) {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (newPassword !== confirmPassword) {
      setErrorMsg("Konfirmasi password baru tidak cocok.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const json = (await res.json()) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal mengubah password.");
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMsg(
        "Password berhasil diperbarui. Semua sesi login lain di perangkat lain telah dicabut.",
      );
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="erp-card p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3 border-b border-border pb-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-base font-bold text-heading">
              Keamanan &amp; Ubah Password
            </h1>
            <p className="text-xs text-muted-foreground">
              Akun aktif: <span className="font-semibold text-foreground-secondary">{userName}</span>{" "}
              (<span className="font-mono">{userEmail}</span> · {userRole})
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-[10px] border border-rose-200 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="flex items-start gap-2 rounded-[10px] border border-emerald-200 bg-status-success-soft px-3.5 py-2.5 text-xs font-medium text-status-success">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Password Saat Ini" required>
            <Input
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Masukkan password saat ini"
            />
          </Field>

          <Field
            label="Password Baru"
            hint="Minimal 8 karakter dan berbeda dari password saat ini"
            required
          >
            <Input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
            />
          </Field>

          <Field label="Konfirmasi Password Baru" required>
            <Input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi password baru"
            />
          </Field>

          <div className="flex justify-end pt-1">
            <Button type="submit" disabled={submitting}>
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              {submitting ? "Menyimpan..." : "Simpan Password Baru"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
