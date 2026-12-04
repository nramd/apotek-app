"use client";

import { SubscriptionPlan, SubscriptionStatus } from "@prisma/client";
import { Building2, CalendarPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form-controls";
import type { TenantAdminDto } from "@/server/admin/tenants";

export function TenantsManager({
  initialTenants,
}: {
  initialTenants: TenantAdminDto[];
}) {
  const router = useRouter();
  const [tenants, setTenants] = useState<TenantAdminDto[]>(initialTenants);
  const [showForm, setShowForm] = useState(false);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [planCode, setPlanCode] = useState<SubscriptionPlan>(
    SubscriptionPlan.STARTER,
  );
  const [subscriptionStatus, setSubscriptionStatus] =
    useState<SubscriptionStatus>(SubscriptionStatus.TRIAL);
  const [maxUsers, setMaxUsers] = useState("5");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  async function handleCreateTenant(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/tenants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          name: name.trim(),
          planCode,
          subscriptionStatus,
          maxUsers: Number(maxUsers || 5),
          ownerName: ownerName.trim(),
          ownerEmail: ownerEmail.trim(),
          ownerPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: json?.error?.message ?? "Gagal mendaftarkan tenant baru.",
        });
        return;
      }
      const created = json.data as TenantAdminDto;
      setTenants((prev) => [...prev, created]);
      setCode("");
      setName("");
      setOwnerName("");
      setOwnerEmail("");
      setOwnerPassword("");
      setShowForm(false);
      setFeedback({
        type: "ok",
        text: `Tenant "${created.name}" (${created.code}) & akun Owner berhasil dibuat.`,
      });
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "Gagal terhubung ke server." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePatchTenant(
    id: string,
    payload: {
      planCode?: SubscriptionPlan;
      subscriptionStatus?: SubscriptionStatus;
      extendDays?: number;
    },
  ) {
    setBusyId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/tenants/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: json?.error?.message ?? "Gagal memperbarui langganan tenant.",
        });
        return;
      }
      const updated = json.data as TenantAdminDto;
      setTenants((prev) => prev.map((t) => (t.id === id ? updated : t)));
      setFeedback({
        type: "ok",
        text: payload.extendDays
          ? `Langganan "${updated.name}" diperpanjang +${payload.extendDays} hari.`
          : `Status langganan "${updated.name}" diperbarui.`,
      });
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "Gagal terhubung ke server." });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            Total Tenant Apotek
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-heading">
            {tenants.length}
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            Tenant Aktif / Trial
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700">
            {
              tenants.filter(
                (t) =>
                  t.subscriptionStatus === "ACTIVE" ||
                  t.subscriptionStatus === "TRIAL",
              ).length
            }
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            Ditangguhkan / Jatuh Tempo
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-rose-700">
            {
              tenants.filter(
                (t) =>
                  t.subscriptionStatus === "SUSPENDED" ||
                  t.subscriptionStatus === "PAST_DUE",
              ).length
            }
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Panel pengelola SaaS: daftarkan apotek pelanggan baru, atur paket, perpanjang masa aktif +30 hari, atau tangguhkan ke mode Read-Only.
        </p>
        <Button
          size="sm"
          variant={showForm ? "secondary" : "primary"}
          onClick={() => setShowForm((v) => !v)}
        >
          <Building2 className="h-4 w-4" aria-hidden="true" />
          {showForm ? "Tutup Form" : "Daftarkan Apotek Tenant"}
        </Button>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleCreateTenant} className="erp-card space-y-4 p-4">
          <h2 className="border-b border-border pb-2 text-sm font-bold text-heading">
            Onboarding Tenant Apotek Baru + Akun Owner
          </h2>
          <div className="grid gap-3 md:grid-cols-4">
            <Field label="Kode Apotek" required hint="Misal APT-002">
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="APT-002"
                required
              />
            </Field>
            <Field label="Nama Apotek" required className="md:col-span-2">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Apotek Berkah Farma"
                required
              />
            </Field>
            <Field label="Maksimal Pengguna">
              <Input
                type="number"
                min={1}
                value={maxUsers}
                onChange={(e) => setMaxUsers(e.target.value)}
                required
              />
            </Field>
          </div>
          <div className="grid gap-3 md:grid-cols-5">
            <Field label="Paket">
              <Select
                value={planCode}
                onChange={(e) => setPlanCode(e.target.value as SubscriptionPlan)}
              >
                <option value={SubscriptionPlan.STARTER}>STARTER</option>
                <option value={SubscriptionPlan.PRO}>PRO</option>
                <option value={SubscriptionPlan.FREE_INTERNAL}>
                  FREE_INTERNAL
                </option>
              </Select>
            </Field>
            <Field label="Status Awal">
              <Select
                value={subscriptionStatus}
                onChange={(e) =>
                  setSubscriptionStatus(e.target.value as SubscriptionStatus)
                }
              >
                <option value={SubscriptionStatus.TRIAL}>TRIAL (14h)</option>
                <option value={SubscriptionStatus.ACTIVE}>ACTIVE</option>
                <option value={SubscriptionStatus.PAST_DUE}>PAST_DUE</option>
              </Select>
            </Field>
            <Field label="Nama Owner" required>
              <Input
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Pemilik Apotek"
                required
              />
            </Field>
            <Field label="Email Owner" required>
              <Input
                type="email"
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="owner@berkah.id"
                required
              />
            </Field>
            <Field label="Password Owner" required>
              <Input
                type="password"
                minLength={8}
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
                required
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setShowForm(false)}
            >
              Batal
            </Button>
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting ? "Memproses..." : "Buat Tenant & Akun Owner"}
            </Button>
          </div>
        </form>
      )}

      <div className="erp-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border text-xs">
            <thead className="bg-surface-subtle text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3.5 py-2.5">Tenant &amp; Owner</th>
                <th className="px-3.5 py-2.5">Paket</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5">Masa Aktif</th>
                <th className="px-3.5 py-2.5 text-right">Penggunaan</th>
                <th className="px-3.5 py-2.5 text-right">Aksi Cepat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface">
              {tenants.map((t) => {
                const statusTone =
                  t.subscriptionStatus === "ACTIVE"
                    ? "emerald"
                    : t.subscriptionStatus === "TRIAL"
                      ? "sky"
                      : t.subscriptionStatus === "PAST_DUE"
                        ? "amber"
                        : "rose";

                return (
                  <tr key={t.id}>
                    <td className="px-3.5 py-2.5">
                      <div className="font-mono text-[11px] font-bold text-primary">
                        {t.code}
                      </div>
                      <div className="font-semibold text-foreground">{t.name}</div>
                      <div className="text-[11px] text-muted-foreground">
                        Owner: {t.ownerEmail ?? "-"}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <Select
                        aria-label={`Paket ${t.name}`}
                        disabled={busyId === t.id}
                        value={t.planCode}
                        onChange={(e) =>
                          void handlePatchTenant(t.id, {
                            planCode: e.target.value as SubscriptionPlan,
                          })
                        }
                        className="h-8 w-36 text-xs"
                      >
                        <option value={SubscriptionPlan.FREE_INTERNAL}>
                          FREE_INTERNAL
                        </option>
                        <option value={SubscriptionPlan.STARTER}>STARTER</option>
                        <option value={SubscriptionPlan.PRO}>PRO</option>
                      </Select>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <Badge tone={statusTone}>{t.subscriptionStatus}</Badge>
                    </td>
                    <td className="px-3.5 py-2.5 tabular-nums text-muted-foreground">
                      {t.subscriptionEndsAt
                        ? t.subscriptionEndsAt.slice(0, 10)
                        : "Tidak dibatasi"}
                    </td>
                    <td className="px-3.5 py-2.5 text-right tabular-nums text-muted-foreground">
                      <div>
                        User: {t.activeUsersCount} / {t.maxUsers}
                      </div>
                      <div className="text-[11px] text-quiet">
                        {t.productCount} produk · {t.salesCount} trx
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busyId === t.id}
                          onClick={() =>
                            void handlePatchTenant(t.id, { extendDays: 30 })
                          }
                        >
                          <CalendarPlus
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          +30 Hari
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busyId === t.id}
                          onClick={() =>
                            void handlePatchTenant(t.id, {
                              subscriptionStatus:
                                t.subscriptionStatus === "SUSPENDED"
                                  ? SubscriptionStatus.ACTIVE
                                  : SubscriptionStatus.SUSPENDED,
                            })
                          }
                        >
                          {t.subscriptionStatus === "SUSPENDED"
                            ? "Aktifkan"
                            : "Suspend"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
