import "server-only";
import { ApotekRole, Prisma, SubscriptionPlan, SubscriptionStatus } from "@prisma/client";
import { AppError } from "@/lib/api/errors";
import { hashPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/prisma";
import type {
  TenantCreateInput,
  TenantSubscriptionUpdateInput,
} from "@/lib/validation/auth";
import { ensureDefaultFinanceSetup } from "@/server/finance/accounts";

export type TenantAdminDto = {
  id: string;
  code: string;
  name: string;
  planCode: SubscriptionPlan;
  subscriptionStatus: SubscriptionStatus;
  subscriptionEndsAt: string | null;
  maxUsers: number;
  activeUsersCount: number;
  productCount: number;
  salesCount: number;
  ownerEmail: string | null;
  createdAt: string;
};

export async function listAllTenants(): Promise<TenantAdminDto[]> {
  const rows = await prisma.apotek.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      memberships: {
        where: { isActive: true },
        include: { user: { select: { email: true } } },
      },
      _count: {
        select: { products: true, saleInvoices: true },
      },
    },
  });

  return rows.map((a) => {
    const owner = a.memberships.find((m) => m.role === ApotekRole.OWNER);
    return {
      id: a.id,
      code: a.code,
      name: a.name,
      planCode: a.planCode,
      subscriptionStatus: a.subscriptionStatus,
      subscriptionEndsAt: a.subscriptionEndsAt
        ? a.subscriptionEndsAt.toISOString()
        : null,
      maxUsers: a.maxUsers,
      activeUsersCount: a.memberships.length,
      productCount: a._count.products,
      salesCount: a._count.saleInvoices,
      ownerEmail: owner?.user.email ?? null,
      createdAt: a.createdAt.toISOString(),
    };
  });
}

export async function createTenantApotek(
  input: TenantCreateInput,
): Promise<TenantAdminDto> {
  const createdId = await prisma.$transaction(async (tx) => {
    const dupCode = await tx.apotek.findUnique({
      where: { code: input.code },
      select: { id: true },
    });
    if (dupCode) {
      throw new AppError(
        409,
        "DUPLICATE_APOTEK_CODE",
        `Kode apotek "${input.code}" sudah digunakan.`,
      );
    }

    const ownerEmail = input.ownerEmail.trim().toLowerCase();
    let ownerUser = await tx.user.findUnique({ where: { email: ownerEmail } });
    if (!ownerUser) {
      ownerUser = await tx.user.create({
        data: {
          email: ownerEmail,
          fullName: input.ownerName.trim(),
          passwordHash: hashPassword(input.ownerPassword),
          isActive: true,
        },
      });
    }

    const endsAt = input.subscriptionEndsAt
      ? new Date(`${input.subscriptionEndsAt}T23:59:59.999+07:00`)
      : input.subscriptionStatus === SubscriptionStatus.TRIAL
        ? new Date(Date.now() + 14 * 86_400_000)
        : null;

    const apotek = await tx.apotek.create({
      data: {
        code: input.code,
        name: input.name.trim(),
        planCode: input.planCode,
        subscriptionStatus: input.subscriptionStatus,
        subscriptionEndsAt: endsAt,
        maxUsers: input.maxUsers,
      },
    });

    await tx.apotekProfile.create({
      data: {
        apotekId: apotek.id,
        email: ownerEmail,
        ownerName: input.ownerName.trim(),
      },
    });

    await tx.warehouse.create({
      data: {
        apotekId: apotek.id,
        code: "WH-UTAMA",
        name: "Gudang Utama",
        isDefault: true,
        isActive: true,
      },
    });

    await tx.unitCatalog.createMany({
      data: [
        { apotekId: apotek.id, code: "STRIP", label: "Strip" },
        { apotekId: apotek.id, code: "BOX", label: "Box" },
        { apotekId: apotek.id, code: "BOTOL", label: "Botol" },
        { apotekId: apotek.id, code: "TUBE", label: "Tube" },
        { apotekId: apotek.id, code: "PCS", label: "Pcs" },
      ],
      skipDuplicates: true,
    });

    await tx.tax.createMany({
      data: [
        {
          apotekId: apotek.id,
          code: "PPN11",
          label: "PPN 11%",
          percentage: new Prisma.Decimal("11.00"),
          isActive: true,
        },
        {
          apotekId: apotek.id,
          code: "NONPPN",
          label: "Tanpa Pajak 0%",
          percentage: new Prisma.Decimal("0.00"),
          isActive: true,
        },
      ],
      skipDuplicates: true,
    });

    await ensureDefaultFinanceSetup(tx, apotek.id);

    await tx.apotekMembership.create({
      data: {
        userId: ownerUser.id,
        apotekId: apotek.id,
        role: ApotekRole.OWNER,
        isActive: true,
      },
    });

    return apotek.id;
  });

  const all = await listAllTenants();
  return all.find((t) => t.id === createdId)!;
}

export async function updateTenantSubscription(
  apotekId: string,
  input: TenantSubscriptionUpdateInput,
): Promise<TenantAdminDto> {
  const existing = await prisma.apotek.findUnique({
    where: { id: apotekId },
  });
  if (!existing) {
    throw new AppError(404, "TENANT_NOT_FOUND", "Apotek tenant tidak ditemukan.");
  }

  let nextEndsAt = existing.subscriptionEndsAt;
  if (input.subscriptionEndsAt !== undefined) {
    nextEndsAt = input.subscriptionEndsAt
      ? new Date(`${input.subscriptionEndsAt}T23:59:59.999+07:00`)
      : null;
  } else if (input.extendDays) {
    const baseMs = Math.max(
      Date.now(),
      existing.subscriptionEndsAt?.getTime() ?? Date.now(),
    );
    nextEndsAt = new Date(baseMs + input.extendDays * 86_400_000);
  }

  await prisma.apotek.update({
    where: { id: apotekId },
    data: {
      ...(input.planCode !== undefined ? { planCode: input.planCode } : {}),
      ...(input.subscriptionStatus !== undefined
        ? { subscriptionStatus: input.subscriptionStatus }
        : input.extendDays
          ? { subscriptionStatus: SubscriptionStatus.ACTIVE }
          : {}),
      ...(input.maxUsers !== undefined ? { maxUsers: input.maxUsers } : {}),
      subscriptionEndsAt: nextEndsAt,
    },
  });

  const all = await listAllTenants();
  return all.find((t) => t.id === apotekId)!;
}
