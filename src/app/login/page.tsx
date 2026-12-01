"use client";

import { LockKeyhole, LogIn, Mail, Store } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form-controls";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next") ?? "/";
  const nextPath = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function submitLogin(targetEmail: string, targetPassword: string) {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: targetEmail.trim(),
          password: targetPassword,
        }),
      });
      const json = (await res.json()) as {
        data?: { user: { fullName: string } };
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Gagal masuk ke sistem.");
        return;
      }
      router.push(nextPath);
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void submitLogin(email, password);
  }

  const demoAccounts = [
    { label: "Owner + Platform Admin", email: "admin@apotek.local" },
    { label: "Apoteker", email: "apoteker@apotek.local" },
    { label: "Kasir Shift", email: "kasir@apotek.local" },
  ];

  return (
    <div className="w-full max-w-md space-y-5">
      <div className="erp-card p-6 sm:p-7 space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-white shadow-xs">
            <Store className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-heading">
              Masuk Sistem ERP Apotek
            </h1>
            <p className="text-xs text-slate-500">
              Autentikasi multi-tenant &amp; kontrol akses peran apotek
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Email Pengguna" required>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <Input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@apotek.id"
                className="pl-9"
              />
            </div>
          </Field>

          <Field label="Password" required>
            <div className="relative">
              <LockKeyhole
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <Input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                className="pl-9"
              />
            </div>
          </Field>

          <Button
            type="submit"
            disabled={submitting}
            className="h-10 w-full text-sm font-bold"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            {submitting ? "Memverifikasi..." : "Masuk Aplikasi"}
          </Button>
        </form>
      </div>

      {process.env.NODE_ENV !== "production" && (
        <div className="erp-card p-4 space-y-2 text-xs">
          <p className="font-semibold text-heading">
            Akun Uji Lokal (Password: <code className="font-mono">Apotek123!</code>)
          </p>
          <div className="grid gap-1.5 sm:grid-cols-3">
            {demoAccounts.map((d) => (
              <button
                key={d.email}
                type="button"
                disabled={submitting}
                onClick={() => {
                  setEmail(d.email);
                  setPassword("Apotek123!");
                }}
                className="cursor-pointer rounded-lg border border-slate-200 bg-surface-subtle px-2.5 py-2 text-left transition-colors hover:border-primary hover:bg-primary-soft/50"
              >
                <div className="font-semibold text-slate-800">{d.label}</div>
                <div className="truncate font-mono text-[10px] text-slate-500">
                  {d.email}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-4">
      <Suspense
        fallback={
          <div className="erp-card h-80 w-full max-w-md animate-pulse p-6" />
        }
      >
        <LoginForm />
      </Suspense>
    </main>
  );
}
