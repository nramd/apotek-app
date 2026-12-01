import { ApotekRole, SubscriptionPlan, SubscriptionStatus } from "@prisma/client";
import { z } from "zod";
import { zDateOnly } from "@/lib/validation/common";

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Format email tidak valid"),
  password: z.string().min(6, "Password minimal 6 karakter").max(128),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(6, "Password saat ini minimal 6 karakter")
      .max(128),
    newPassword: z
      .string()
      .min(8, "Password baru minimal 8 karakter")
      .max(128),
    confirmPassword: z
      .string()
      .min(8, "Konfirmasi password minimal 8 karakter")
      .max(128),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Konfirmasi password baru tidak cocok",
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    path: ["newPassword"],
    message: "Password baru tidak boleh sama dengan password saat ini",
  });

export const switchApotekSchema = z.object({
  apotekId: z.string().cuid("ID apotek tidak valid"),
});

export const staffCreateSchema = z.object({
  email: z.string().trim().toLowerCase().email("Format email tidak valid"),
  fullName: z.string().trim().min(2, "Nama lengkap minimal 2 karakter").max(100),
  password: z.string().min(8, "Password minimal 8 karakter").max(128),
  role: z.enum(ApotekRole).default(ApotekRole.KASIR),
});

export const staffUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  role: z.enum(ApotekRole).optional(),
  isActive: z.boolean().optional(),
  newPassword: z.string().min(8, "Password baru minimal 8 karakter").max(128).optional(),
});

export const tenantCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(3, "Kode apotek minimal 3 karakter")
    .max(20)
    .regex(/^[A-Z0-9-]+$/, "Kode apotek hanya boleh huruf kapital, angka, dan '-'"),
  name: z.string().trim().min(3, "Nama apotek minimal 3 karakter").max(120),
  planCode: z.enum(SubscriptionPlan).default(SubscriptionPlan.STARTER),
  subscriptionStatus: z.enum(SubscriptionStatus).default(SubscriptionStatus.TRIAL),
  subscriptionEndsAt: zDateOnly.nullable().optional(),
  maxUsers: z.coerce.number().int().min(1).max(200).default(5),
  ownerEmail: z.string().trim().toLowerCase().email("Email owner tidak valid"),
  ownerName: z.string().trim().min(2, "Nama owner minimal 2 karakter").max(100),
  ownerPassword: z.string().min(8, "Password owner minimal 8 karakter").max(128),
});

export const tenantSubscriptionUpdateSchema = z.object({
  planCode: z.enum(SubscriptionPlan).optional(),
  subscriptionStatus: z.enum(SubscriptionStatus).optional(),
  subscriptionEndsAt: zDateOnly.nullable().optional(),
  extendDays: z.coerce.number().int().min(1).max(3650).optional(),
  maxUsers: z.coerce.number().int().min(1).max(200).optional(),
});

export type LoginInput = z.output<typeof loginSchema>;
export type ChangePasswordInput = z.output<typeof changePasswordSchema>;
export type StaffCreateInput = z.output<typeof staffCreateSchema>;
export type StaffUpdateInput = z.output<typeof staffUpdateSchema>;
export type TenantCreateInput = z.output<typeof tenantCreateSchema>;
export type TenantSubscriptionUpdateInput = z.output<
  typeof tenantSubscriptionUpdateSchema
>;
