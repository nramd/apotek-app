"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ContactType, Sex } from "@prisma/client";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { ContactBaseFields } from "@/components/contacts/contact-base-fields";
import { useContactActions } from "@/components/contacts/use-contact-submit";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { MoneyInput } from "@/components/ui/money-input";
import {
  type CustomerContactFormValues,
  customerContactInput,
} from "@/lib/validation/contact";
import type { ContactDetail } from "@/server/contacts/dto";

export function CustomerForm({
  mode,
  contact,
  customerCategories = [],
}: {
  mode: "create" | "edit";
  contact?: ContactDetail;
  customerCategories?: {
    code: string;
    name: string;
    defaultDiscountPercent: string;
  }[];
}) {
  const router = useRouter();
  const c = contact?.customer;

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CustomerContactFormValues>({
    resolver: zodResolver(customerContactInput),
    defaultValues: {
      contactType: ContactType.CUSTOMER,
      name: contact?.name ?? "",
      phone: contact?.phone ?? "",
      email: contact?.email ?? "",
      address: contact?.address ?? "",
      nik: contact?.nik ?? "",
      notes: contact?.notes ?? "",
      customer: {
        contactCode: c?.contactCode ?? "",
        medicalRecordCode: c?.medicalRecordCode ?? "",
        sex: c?.sex ?? null,
        birthDate: c?.birthDate ?? null,
        birthPlace: c?.birthPlace ?? "",
        occupation: c?.occupation ?? "",
        institution: c?.institution ?? "",
        province: c?.province ?? "",
        regency: c?.regency ?? "",
        district: c?.district ?? "",
        village: c?.village ?? "",
        memberId: c?.memberId ?? "",
        membershipCode: c?.membershipCode ?? "",
        totalReceivableLimit: c?.totalReceivableLimit ?? "0",
      },
    },
  });

  const { serverError, submitting, deleting, submitContact, deleteContact } =
    useContactActions({
      mode,
      contactId: contact?.id,
      tab: "pasien",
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
          1. Kode Rekam Medis & Identitas Pasien
        </h2>
        <div className="mb-3 grid gap-3 md:grid-cols-2">
          <Field
            label="Nomor Rekam Medis (EMR)"
            hint={
              mode === "create"
                ? "Kosongkan untuk generate otomatis (EMR000001)"
                : undefined
            }
            error={errors.customer?.medicalRecordCode?.message}
          >
            <Input
              placeholder="Otomatis (EMR000001)"
              className="font-mono uppercase"
              {...register("customer.medicalRecordCode")}
            />
          </Field>

          <Field
            label="Kode Pelanggan (CUS)"
            hint={
              mode === "create"
                ? "Kosongkan untuk generate otomatis (CUS000001)"
                : undefined
            }
            error={errors.customer?.contactCode?.message}
          >
            <Input
              placeholder="Otomatis (CUS000001)"
              className="font-mono uppercase"
              {...register("customer.contactCode")}
            />
          </Field>
        </div>

        <ContactBaseFields
          register={register}
          errors={errors}
          namePlaceholder="Nama pasien / pelanggan"
          addressHint="Wajib terisi untuk pelaporan resep Narkotika / Psikotropika (SIPNAP)."
        />
      </section>

      <section className="erp-card p-4">
        <h2 className="mb-3 text-sm font-semibold text-foreground">
          2. Data Demografi & Keanggotaan
        </h2>
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Jenis Kelamin" error={errors.customer?.sex?.message}>
            <Controller
              control={control}
              name="customer.sex"
              render={({ field }) => (
                <Select
                  value={field.value ?? ""}
                  onChange={(e) =>
                    field.onChange(
                      e.target.value === "" ? null : (e.target.value as Sex),
                    )
                  }
                >
                  <option value="">-- Pilih --</option>
                  <option value={Sex.L}>Laki-laki (L)</option>
                  <option value={Sex.P}>Perempuan (P)</option>
                </Select>
              )}
            />
          </Field>

          <Field
            label="Tempat Lahir"
            error={errors.customer?.birthPlace?.message}
          >
            <Input {...register("customer.birthPlace")} />
          </Field>

          <Field
            label="Tanggal Lahir"
            error={errors.customer?.birthDate?.message}
          >
            <Controller
              control={control}
              name="customer.birthDate"
              render={({ field }) => (
                <Input
                  type="date"
                  value={field.value ?? ""}
                  onChange={(e) =>
                    field.onChange(e.target.value === "" ? null : e.target.value)
                  }
                />
              )}
            />
          </Field>

          <Field label="Pekerjaan" error={errors.customer?.occupation?.message}>
            <Input {...register("customer.occupation")} />
          </Field>

          <Field label="Instansi" error={errors.customer?.institution?.message}>
            <Input {...register("customer.institution")} />
          </Field>

          <Field
            label="Limit Piutang Kredit"
            error={errors.customer?.totalReceivableLimit?.message}
          >
            <Controller
              control={control}
              name="customer.totalReceivableLimit"
              render={({ field }) => (
                <MoneyInput value={field.value ?? "0"} onChange={field.onChange} />
              )}
            />
          </Field>

          <Field label="Provinsi" error={errors.customer?.province?.message}>
            <Input {...register("customer.province")} />
          </Field>

          <Field
            label="Kabupaten / Kota"
            error={errors.customer?.regency?.message}
          >
            <Input {...register("customer.regency")} />
          </Field>

          <Field label="Kecamatan" error={errors.customer?.district?.message}>
            <Input {...register("customer.district")} />
          </Field>

          <Field label="Kelurahan / Desa" error={errors.customer?.village?.message}>
            <Input {...register("customer.village")} />
          </Field>

          <Field label="ID Member" error={errors.customer?.memberId?.message}>
            <Input {...register("customer.memberId")} />
          </Field>

          <Field
            label="Kode Tier Member"
            error={errors.customer?.membershipCode?.message}
          >
            <Input
              list="customer-category-options"
              placeholder="Mis. MEMBER / VIP"
              className="uppercase"
              {...register("customer.membershipCode")}
            />
            {customerCategories.length > 0 && (
              <datalist id="customer-category-options">
                {customerCategories.map((cat) => (
                  <option key={cat.code} value={cat.code}>
                    {cat.name} (Diskon {cat.defaultDiscountPercent}%)
                  </option>
                ))}
              </datalist>
            )}
          </Field>
        </div>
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
              {deleting ? "Menghapus..." : "Hapus Pasien"}
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => router.push("/master/kontak?tab=pasien")}
          >
            Batal
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Menyimpan..." : "Simpan Pasien"}
          </Button>
        </div>
      </div>
    </form>
  );
}
