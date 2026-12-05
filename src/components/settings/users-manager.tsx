"use client";

import { ApotekRole } from "@prisma/client";
import { KeyRound, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, StatusPill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { Switch } from "@/components/ui/switch";
import { SortableTh, TableContainer } from "@/components/ui/table-shell";
import { useTableSort } from "@/components/ui/use-table-sort";
import type { TenantStaffDto } from "@/server/auth/service";

export function UsersManager({
  initialUsers,
  maxUsers,
  currentUserId,
}: {
  initialUsers: TenantStaffDto[];
  maxUsers: number;
  currentUserId: string;
}) {
  const router = useRouter();
  const [users, setUsers] = useState<TenantStaffDto[]>(initialUsers);
  const [showForm, setShowForm] = useState(false);

  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<ApotekRole>(ApotekRole.KASIR);

  const [submitting, setSubmitting] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const activeCount = users.filter((u) => u.isActive).length;

  const { sortKey, sortDir, toggleSort, sortedItems } = useTableSort(users, {
    name: (u) => u.fullName,
    role: (u) => u.role,
    status: (u) => u.isActive,
    lastLogin: (u) => u.lastLoginAt ?? "",
  });

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/settings/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          fullName: fullName.trim(),
          password,
          role,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: json?.error?.message ?? "Gagal menambahkan staf.",
        });
        return;
      }
      const created = json.data as TenantStaffDto;
      setUsers((prev) => [...prev, created]);
      setEmail("");
      setFullName("");
      setPassword("");
      setRole(ApotekRole.KASIR);
      setShowForm(false);
      setFeedback({
        type: "ok",
        text: `Akun staf "${created.fullName}" (${created.role}) berhasil ditambahkan.`,
      });
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "Gagal terhubung ke server." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePatchUser(
    userId: string,
    payload: {
      role?: ApotekRole;
      isActive?: boolean;
      newPassword?: string;
    },
  ) {
    setBusyUserId(userId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/settings/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: json?.error?.message ?? "Gagal memperbarui staf.",
        });
        return;
      }
      const updated = json.data as TenantStaffDto;
      setUsers((prev) => prev.map((u) => (u.userId === userId ? updated : u)));
      setFeedback({
        type: "ok",
        text: payload.newPassword
          ? `Password "${updated.fullName}" berhasil direset.`
          : `Data "${updated.fullName}" diperbarui.`,
      });
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "Gagal terhubung ke server." });
    } finally {
      setBusyUserId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            Pengguna Aktif / Kuota Paket
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-heading">
            {activeCount} / {maxUsers}
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            Owner &amp; Apoteker
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-status-success">
            {
              users.filter(
                (u) => u.isActive && (u.role === "OWNER" || u.role === "APOTEKER"),
              ).length
            }
          </p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            Kasir Aktif
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
            {users.filter((u) => u.isActive && u.role === "KASIR").length}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Atur akun login &amp; peran (OWNER akses penuh, APOTEKER klinis/stok/SP, KASIR fokus POS &amp; resep).
        </p>
        <Button
          size="sm"
          variant={showForm ? "secondary" : "primary"}
          onClick={() => setShowForm((v) => !v)}
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          {showForm ? "Tutup Form" : "Tambah Staf Baru"}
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
        <form onSubmit={handleCreateUser} className="erp-card space-y-3 p-4">
          <h2 className="border-b border-border pb-2 text-sm font-bold text-heading">
            Tambah Akun Staf Apotek
          </h2>
          <div className="grid gap-3 md:grid-cols-4">
            <Field label="Nama Lengkap" required>
              <Input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Apt. Siti Rahma"
                required
              />
            </Field>
            <Field label="Email Login" required>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staf@apotek.id"
                required
              />
            </Field>
            <Field label="Password Awal" required hint="Minimal 8 karakter">
              <Input
                type="password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Field>
            <Field label="Peran (Role)" required>
              <Select
                value={role}
                onChange={(e) => setRole(e.target.value as ApotekRole)}
              >
                <option value={ApotekRole.KASIR}>KASIR</option>
                <option value={ApotekRole.APOTEKER}>APOTEKER</option>
                <option value={ApotekRole.OWNER}>OWNER</option>
              </Select>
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
              {submitting ? "Menyimpan..." : "Simpan Akun Staf"}
            </Button>
          </div>
        </form>
      )}

      <TableContainer>
        <table className="min-w-full divide-y divide-border text-[13px]">
          <thead className="border-b border-border bg-surface">
            <tr>
              <SortableTh
                label="Pengguna"
                active={sortKey === "name"}
                direction={sortDir}
                onClick={() => toggleSort("name")}
              />
              <SortableTh
                label="Peran"
                active={sortKey === "role"}
                direction={sortDir}
                onClick={() => toggleSort("role")}
              />
              <SortableTh
                label="Status"
                active={sortKey === "status"}
                direction={sortDir}
                onClick={() => toggleSort("status")}
              />
              <SortableTh
                label="Login Terakhir"
                active={sortKey === "lastLogin"}
                direction={sortDir}
                onClick={() => toggleSort("lastLogin")}
              />
              <th className="px-4 py-3.5 text-right text-[13px] font-semibold text-foreground-secondary">
                Aktif &amp; Aksi
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-surface">
            {sortedItems.map((u) => {
              const isSelf = u.userId === currentUserId;
              return (
                <tr key={u.userId} className="transition-colors hover:bg-surface-subtle/70">
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-foreground">
                      {u.fullName}{" "}
                      {isSelf && <Badge tone="sky">Anda</Badge>}
                    </div>
                    <div className="font-mono text-[11px] text-muted-foreground">
                      {u.email}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <Select
                      aria-label={`Ubah role ${u.fullName}`}
                      disabled={busyUserId === u.userId}
                      value={u.role}
                      onChange={(e) =>
                        void handlePatchUser(u.userId, {
                          role: e.target.value as ApotekRole,
                        })
                      }
                      className="h-8.5 w-36 text-xs"
                    >
                      <option value={ApotekRole.OWNER}>OWNER</option>
                      <option value={ApotekRole.APOTEKER}>APOTEKER</option>
                      <option value={ApotekRole.KASIR}>KASIR</option>
                    </Select>
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusPill active={u.isActive} />
                  </td>
                  <td className="px-4 py-3.5 tabular-nums text-muted-foreground">
                    {u.lastLoginAt
                      ? new Intl.DateTimeFormat("id-ID", {
                          dateStyle: "short",
                          timeStyle: "short",
                          timeZone: "Asia/Jakarta",
                        }).format(new Date(u.lastLoginAt))
                      : "Belum pernah"}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center justify-end gap-3">
                      <Switch
                        size="sm"
                        aria-label={`Ubah status aktif ${u.fullName}`}
                        checked={u.isActive}
                        disabled={busyUserId === u.userId || isSelf}
                        onCheckedChange={(next) =>
                          void handlePatchUser(u.userId, { isActive: next })
                        }
                      />
                      <Button
                        size="sm"
                        variant="outline-primary"
                        disabled={busyUserId === u.userId}
                        onClick={() => {
                          const pwd = window.prompt(
                            `Masukkan password baru untuk ${u.fullName} (min. 8 karakter):`,
                          );
                          if (pwd && pwd.trim().length >= 8) {
                            void handlePatchUser(u.userId, {
                              newPassword: pwd.trim(),
                            });
                          }
                        }}
                      >
                        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                        Reset Pass
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableContainer>
    </div>
  );
}
