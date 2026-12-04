"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ContactType } from "@prisma/client";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { ContactBaseFields } from "@/components/contacts/contact-base-fields";
import { useContactActions } from "@/components/contacts/use-contact-submit";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form-controls";
import { MoneyInput } from "@/components/ui/money-input";
import {
  type SupplierContactFormValues,
  supplierContactInput,
} from "@/lib/validation/contact";
import type { ContactDetail } from "@/server/contacts/dto";

export function SupplierForm({
  mode,
  contact,
}: {
  mode: "create" | "edit";
  contact?: ContactDetail;
}) {
  const router = useRouter();
  const s = contact?.supplier;

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<SupplierContactFormValues>({
    resolver: zodResolver(supplierContactInput),
    defaultValues: {
      contactType: ContactType.SUPPLIER,
      name: contact?.name ?? "",
      phone: contact?.phone ?? "",
      email: contact?.email ?? "",
      address: contact?.address ?? "",
      nik: contact?.nik ?? "",
      notes: contact?.notes ?? "",
      supplier: {
        pbfCode: s?.pbfCode ?? "",
        npwp: s?.npwp ?? "",
        personInChargeName: s?.personInChargeName ?? "",
        sipaNumber: s?.sipaNumber ?? "",
        sipaExpiredAt: s?.sipaExpiredAt ?? null,
        goodPracticeCertificateNumber: s?.goodPracticeCertificateNumber ?? "",
        goodPracticeCertificateExpiredAt:
          s?.goodPracticeCertificateExpiredAt ?? null,
        businessPermitNumber: s?.businessPermitNumber ?? "",
        businessPermitExpiredAt: s?.businessPermitExpiredAt ?? null,
        creditPaymentDueInDays: s?.creditPaymentDueInDays ?? 30,
        minimalOrder: s?.minimalOrder ?? "0",
        returnBeforeExpiredInMonths: s?.returnBeforeExpiredInMonths ?? 3,
      },
    },
  });

  const { serverError, submitting, deleting, submitContact, deleteContact } =
    useContactActions({
      mode,
      contactId: contact?.id,
      tab: "supplier",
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
          1. Identitas Supplier / PBF
        </h2>
        <ContactBaseFields
          register={register}
          errors={errors}
          namePlaceholder="Mis. PT Kimia Farma Trading & Distribution"
        />
      </section>

      <section className="erp-card p-4">
        <h2 className="mb-3 text-sm font-semibold text-foreground">
          2. Legalitas Farmasi (PBF, NPWP, SIPA, CDOB)
        </h2>
        <div className="grid gap-3 md:grid-cols-3">
          <Field
            label="Kode PBF"
            error={errors.supplier?.pbfCode?.message}
          >
            <Input
              placeholder="PBF-..."
              className="font-mono"
              {...register("supplier.pbfCode")}
            />
          </Field>

          <Field
            label="NPWP (15/16 Digit)"
            error={errors.supplier?.npwp?.message}
          >
            <Input
              placeholder="01.234.567.8-901.000"
              className="font-mono"
              {...register("supplier.npwp")}
            />
          </Field>

          <Field
            label="Nama Apoteker / PJ PBF"
            error={errors.supplier?.personInChargeName?.message}
          >
            <Input {...register("supplier.personInChargeName")} />
          </Field>

          <Field
            label="Nomor SIPA PBF"
            error={errors.supplier?.sipaNumber?.message}
          >
            <Input {...register("supplier.sipaNumber")} />
          </Field>

          <Field
            label="Masa Berlaku SIPA"
            error={errors.supplier?.sipaExpiredAt?.message}
          >
            <Controller
              control={control}
              name="supplier.sipaExpiredAt"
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

          <div className="hidden md:block" />

          <Field
            label="Nomor Sertifikat CDOB"
            error={errors.supplier?.goodPracticeCertificateNumber?.message}
          >
            <Input {...register("supplier.goodPracticeCertificateNumber")} />
          </Field>

          <Field
            label="Masa Berlaku CDOB"
            error={errors.supplier?.goodPracticeCertificateExpiredAt?.message}
          >
            <Controller
              control={control}
              name="supplier.goodPracticeCertificateExpiredAt"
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

          <div className="hidden md:block" />

          <Field
            label="Nomor Izin Usaha"
            error={errors.supplier?.businessPermitNumber?.message}
          >
            <Input {...register("supplier.businessPermitNumber")} />
          </Field>

          <Field
            label="Masa Berlaku Izin Usaha"
            error={errors.supplier?.businessPermitExpiredAt?.message}
          >
            <Controller
              control={control}
              name="supplier.businessPermitExpiredAt"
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
        </div>
      </section>

      <section className="erp-card p-4">
        <h2 className="mb-3 text-sm font-semibold text-foreground">
          3. Ketentuan Pembelian & Retur
        </h2>
        <div className="grid gap-3 md:grid-cols-3">
          <Field
            label="Termin Kredit / TOP (Hari)"
            error={errors.supplier?.creditPaymentDueInDays?.message}
          >
            <Input
              type="number"
              min={0}
              className="text-right tabular-nums"
              {...register("supplier.creditPaymentDueInDays", {
                valueAsNumber: true,
              })}
            />
          </Field>

          <Field
            label="Minimum Order"
            error={errors.supplier?.minimalOrder?.message}
          >
            <Controller
              control={control}
              name="supplier.minimalOrder"
              render={({ field }) => (
                <MoneyInput value={field.value ?? "0"} onChange={field.onChange} />
              )}
            />
          </Field>

          <Field
            label="Batas Retur Sebelum ED (Bulan)"
            error={errors.supplier?.returnBeforeExpiredInMonths?.message}
          >
            <Input
              type="number"
              min={0}
              className="text-right tabular-nums"
              {...register("supplier.returnBeforeExpiredInMonths", {
                valueAsNumber: true,
              })}
            />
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
              {deleting ? "Menghapus..." : "Hapus Supplier"}
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => router.push("/master/kontak?tab=supplier")}
          >
            Batal
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Menyimpan..." : "Simpan Supplier"}
          </Button>
        </div>
      </div>
    </form>
  );
}
