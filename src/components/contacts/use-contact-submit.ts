"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FieldPath, FieldValues, UseFormSetError } from "react-hook-form";
import type { ContactTabKey } from "@/components/contacts/contact-filters";
import type { ContactDetail } from "@/server/contacts/dto";

export function useContactActions<TValues extends FieldValues>(options: {
  mode: "create" | "edit";
  contactId?: string;
  tab: ContactTabKey;
  setError: UseFormSetError<TValues>;
}) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function submitContact(payload: TValues) {
    setSubmitting(true);
    setServerError(null);
    try {
      const url =
        options.mode === "create"
          ? "/api/contacts"
          : `/api/contacts/${options.contactId}`;
      const res = await fetch(url, {
        method: options.mode === "create" ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as {
        data?: ContactDetail;
        error?: {
          message: string;
          fieldErrors?: Record<string, string[]>;
        };
      };

      if (!res.ok) {
        if (json.error?.fieldErrors) {
          for (const [path, messages] of Object.entries(
            json.error.fieldErrors,
          )) {
            if (messages[0]) {
              options.setError(path as FieldPath<TValues>, {
                message: messages[0],
              });
            }
          }
        }
        setServerError(json.error?.message ?? "Gagal menyimpan kontak.");
        return;
      }

      if (options.mode === "create" && json.data) {
        router.push(`/master/kontak/${json.data.id}`);
      }
      router.refresh();
    } catch {
      setServerError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteContact(displayName: string) {
    if (!options.contactId) return;
    if (!window.confirm(`Hapus kontak "${displayName}"?`)) return;
    setDeleting(true);
    setServerError(null);
    try {
      const res = await fetch(`/api/contacts/${options.contactId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message: string } };
        setServerError(json.error?.message ?? "Gagal menghapus kontak.");
        return;
      }
      router.push(`/master/kontak?tab=${options.tab}`);
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  return {
    serverError,
    submitting,
    deleting,
    submitContact,
    deleteContact,
  };
}
