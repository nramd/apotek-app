"use client";

import type { FieldErrors, FieldValues, Path, UseFormRegister } from "react-hook-form";
import { Field, Input, Textarea } from "@/components/ui/form-controls";

type BaseShape = FieldValues & {
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  nik?: string | null;
  notes?: string | null;
};

export function ContactBaseFields<T extends BaseShape>({
  register,
  errors,
  namePlaceholder,
  addressHint,
}: {
  register: UseFormRegister<T>;
  errors: FieldErrors<T>;
  namePlaceholder: string;
  addressHint?: string;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Field
        label="Nama Lengkap / Badan Usaha"
        required
        error={errors.name?.message as string | undefined}
      >
        <Input
          placeholder={namePlaceholder}
          {...register("name" as Path<T>)}
        />
      </Field>

      <Field
        label="No. Telepon / WhatsApp"
        error={errors.phone?.message as string | undefined}
      >
        <Input placeholder="081234567890" {...register("phone" as Path<T>)} />
      </Field>

      <Field label="Email" error={errors.email?.message as string | undefined}>
        <Input
          type="email"
          placeholder="kontak@contoh.id"
          {...register("email" as Path<T>)}
        />
      </Field>

      <Field label="NIK (16 Digit)" error={errors.nik?.message as string | undefined}>
        <Input
          placeholder="3503..."
          className="font-mono"
          {...register("nik" as Path<T>)}
        />
      </Field>

      <Field
        label="Alamat Lengkap"
        hint={addressHint}
        error={errors.address?.message as string | undefined}
      >
        <Textarea rows={2} {...register("address" as Path<T>)} />
      </Field>

      <Field label="Catatan" error={errors.notes?.message as string | undefined}>
        <Textarea rows={2} {...register("notes" as Path<T>)} />
      </Field>
    </div>
  );
}
