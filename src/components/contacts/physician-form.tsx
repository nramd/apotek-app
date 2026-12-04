"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ContactType } from "@prisma/client";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { ContactBaseFields } from "@/components/contacts/contact-base-fields";
import { useContactActions } from "@/components/contacts/use-contact-submit";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form-controls";
import {
  type PhysicianContactFormValues,
  physicianContactInput,
} from "@/lib/validation/contact";
import type { ContactDetail } from "@/server/contacts/dto";

export function PhysicianForm({
  mode,
  contact,
}: {
  mode: "create" | "edit";
  contact?: ContactDetail;
}) {
  const router = useRouter();
  const p = contact?.physician;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<PhysicianContactFormValues>({
    resolver: zodResolver(physicianContactInput),
    defaultValues: {
      contactType: ContactType.PHYSICIAN,
      name: contact?.name ?? "",
      phone: contact?.phone ?? "",
      email: contact?.email ?? "",
      address: contact?.address ?? "",
      nik: contact?.nik ?? "",
      notes: contact?.notes ?? "",
      physician: {
        sip: p?.sip ?? "",
        specialization: p?.specialization ?? "",
      },
    },
  });

  const { serverError, submitting, deleting, submitContact, deleteContact } =
    useContactActions({
      mode,
      contactId: contact?.id,
      tab: "dokter",
      setError,
    });

  return (
    <form onSubmit={handleSubmit(submitContact)} className="space-y-5">
      {serverError && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {serverError}
        </div>
      )}

      <section className="erp-card p-4">
        <h2 className="mb-3 text-sm font-semibold text-foreground">
          1. Identitas & Kredensial Dokter
        </h2>
        <div className="mb-3 grid gap-3 md:grid-cols-2">
          <Field
            label="Nomor SIP Dokter"
            required
            hint="Wajib untuk seluruh resep Narkotika & Psikotropika (SIPNAP)."
            error={errors.physician?.sip?.message}
          >
            <Input
              placeholder="Mis. 503/SIP.012/DINKES/2025"
              className="font-mono"
              {...register("physician.sip")}
            />
          </Field>

          <Field
            label="Spesialisasi"
            error={errors.physician?.specialization?.message}
          >
            <Input
              placeholder="Dokter Umum / Penyakit Dalam / Anak"
              {...register("physician.specialization")}
            />
          </Field>
        </div>

        <ContactBaseFields
          register={register}
          errors={errors}
          namePlaceholder="dr. Nama Dokter"
          addressHint="Alamat praktik dokter wajib terisi untuk pelaporan SIPNAP."
        />
      </section>

      <div className="flex items-center justify-between gap-3">
        <div>
          {mode === "edit" && contact && (
            <Button
              variant="danger"
              disabled={deleting}
              onClick={() => deleteContact(contact.name)}
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? "Menghapus..." : "Hapus Dokter"}
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => router.push("/master/kontak?tab=dokter")}
          >
            Batal
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Menyimpan..." : "Simpan Dokter"}
          </Button>
        </div>
      </div>
    </form>
  );
}
