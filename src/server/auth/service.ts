import "server-only";
import { ApotekRole } from "@prisma/client";
import type { ApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from "@/lib/auth/password";
import { prisma } from "@/lib/prisma";
import type {
  ChangePasswordInput,
  LoginInput,
  StaffCreateInput,
  StaffUpdateInput,
} from "@/lib/validation/auth";

const SESSION_DAYS = 7;

export type TenantStaffDto = {
  membershipId: string;
  userId: string;
  email: string;
  fullName: string;
  role: ApotekRole;
  isActive: boolean;
  isPlatformAdmin: boolean;
  lastLoginAt: string | null;
  createdAt: string;
};

export async function loginWithPassword(
  input: LoginInput,
  userAgent?: string | null,
) {
  const user = await prisma.user.findUnique({
    where: { email: input.email.trim().toLowerCase() },
    include: {
      memberships: {
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
        include: {
          apotek: {
            select: {
              id: true,
              code: true,
              name: true,
              planCode: true,
              subscriptionStatus: true,
            },
          },
        },
      },
    },
  });

  if (!user || !user.isActive || !verifyPassword(input.password, user.passwordHash)) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Email atau password salah.");
  }

  const firstMembership = user.memberships[0];
  if (!firstMembership) {
    throw new AppError(
      403,
      "NO_ACTIVE_TENANT",
      "Akun Anda belum terhubung ke apotek aktif mana pun.",
    );
  }

  const { rawToken, tokenHash } = generateSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);

  await prisma.$transaction([
    prisma.authSession.create({
      data: {
        tokenHash,
        userId: user.id,
        activeApotekId: firstMembership.apotekId,
        expiresAt,
        userAgent: userAgent ? userAgent.slice(0, 200) : null,
      },
    }),
    prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    }),
  ]);

  return {
    rawToken,
    expiresAt,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: firstMembership.role,
      isPlatformAdmin: user.isPlatformAdmin,
    },
    apotek: firstMembership.apotek,
  };
}

export async function logoutByToken(rawToken: string | undefined) {
  if (!rawToken) return;
  const tokenHash = hashSessionToken(rawToken);
  await prisma.authSession.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function switchActiveApotek(
  ctx: ApotekContext,
  rawToken: string,
  apotekId: string,
) {
  const membership = await prisma.apotekMembership.findUnique({
    where: {
      userId_apotekId: { userId: ctx.user.id, apotekId },
    },
    include: {
      apotek: { select: { id: true, code: true, name: true } },
    },
  });

  if (!membership || !membership.isActive) {
    throw new AppError(
      403,
      "APOTEK_ACCESS_DENIED",
      "Anda tidak memiliki akses aktif ke cabang/apotek tersebut.",
    );
  }

  await prisma.authSession.updateMany({
    where: {
      tokenHash: hashSessionToken(rawToken),
      userId: ctx.user.id,
      revokedAt: null,
    },
    data: { activeApotekId: apotekId },
  });

  return {
    apotekId: membership.apotek.id,
    apotekCode: membership.apotek.code,
    apotekName: membership.apotek.name,
    role: membership.role,
  };
}

export async function listTenantUsers(
  ctx: ApotekContext,
): Promise<TenantStaffDto[]> {
  const rows = await prisma.apotekMembership.findMany({
    where: { apotekId: ctx.apotek.id },
    orderBy: [{ isActive: "desc" }, { role: "asc" }, { createdAt: "asc" }],
    include: { user: true },
  });

  return rows.map((m) => ({
    membershipId: m.id,
    userId: m.user.id,
    email: m.user.email,
    fullName: m.user.fullName,
    role: m.role,
    isActive: m.isActive && m.user.isActive,
    isPlatformAdmin: m.user.isPlatformAdmin,
    lastLoginAt: m.user.lastLoginAt ? m.user.lastLoginAt.toISOString() : null,
    createdAt: m.createdAt.toISOString(),
  }));
}

export async function createTenantUser(
  ctx: ApotekContext,
  input: StaffCreateInput,
): Promise<TenantStaffDto> {
  const membershipId = await prisma.$transaction(async (tx) => {
    const activeCount = await tx.apotekMembership.count({
      where: { apotekId: ctx.apotek.id, isActive: true },
    });
    if (activeCount >= ctx.apotek.maxUsers) {
      throw new AppError(
        409,
        "MAX_USERS_REACHED",
        `Kuota pengguna aktif paket Anda sudah penuh (${activeCount}/${ctx.apotek.maxUsers}).`,
      );
    }

    const email = input.email.trim().toLowerCase();
    const existingUser = await tx.user.findUnique({ where: { email } });

    if (existingUser) {
      const existingMem = await tx.apotekMembership.findUnique({
        where: {
          userId_apotekId: { userId: existingUser.id, apotekId: ctx.apotek.id },
        },
      });
      if (existingMem) {
        throw new AppError(
          409,
          "DUPLICATE_MEMBER",
          `Pengguna dengan email "${email}" sudah terdaftar di apotek ini.`,
        );
      }
      throw new AppError(
        409,
        "EMAIL_ALREADY_REGISTERED",
        "Email sudah terdaftar di apotek lain atau akun platform. Gunakan email baru atau hubungi Administrator Platform.",
      );
    }

    const user = await tx.user.create({
      data: {
        email,
        fullName: input.fullName.trim(),
        passwordHash: hashPassword(input.password),
        isActive: true,
      },
    });

    const createdMem = await tx.apotekMembership.create({
      data: {
        userId: user.id,
        apotekId: ctx.apotek.id,
        role: input.role,
        isActive: true,
      },
      select: { id: true },
    });

    return createdMem.id;
  });

  const all = await listTenantUsers(ctx);
  return all.find((u) => u.membershipId === membershipId)!;
}

export async function updateTenantUser(
  ctx: ApotekContext,
  targetUserId: string,
  input: StaffUpdateInput,
): Promise<TenantStaffDto> {
  await prisma.$transaction(async (tx) => {
    const membership = await tx.apotekMembership.findUnique({
      where: {
        userId_apotekId: { userId: targetUserId, apotekId: ctx.apotek.id },
      },
      include: { user: true },
    });

    if (!membership) {
      throw new AppError(404, "USER_NOT_FOUND", "Pengguna apotek tidak ditemukan.");
    }

    const removingOwner =
      membership.role === ApotekRole.OWNER &&
      ((input.role && input.role !== ApotekRole.OWNER) ||
        input.isActive === false);

    if (removingOwner) {
      const otherActiveOwners = await tx.apotekMembership.count({
        where: {
          apotekId: ctx.apotek.id,
          role: ApotekRole.OWNER,
          isActive: true,
          userId: { not: targetUserId },
        },
      });
      if (otherActiveOwners === 0) {
        throw new AppError(
          409,
          "LAST_OWNER_PROTECTED",
          "Minimal harus ada 1 akun OWNER aktif di apotek ini.",
        );
      }
    }

    if (input.isActive === true && !membership.isActive) {
      const activeCount = await tx.apotekMembership.count({
        where: { apotekId: ctx.apotek.id, isActive: true },
      });
      if (activeCount >= ctx.apotek.maxUsers) {
        throw new AppError(
          409,
          "MAX_USERS_REACHED",
          `Kuota pengguna aktif sudah penuh (${activeCount}/${ctx.apotek.maxUsers}).`,
        );
      }
    }

    if (input.role !== undefined || input.isActive !== undefined) {
      await tx.apotekMembership.update({
        where: { id: membership.id },
        data: {
          ...(input.role !== undefined ? { role: input.role } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
      });
    }

    if (input.fullName !== undefined || input.newPassword !== undefined) {
      if (targetUserId !== ctx.user.id) {
        const totalMemberships = await tx.apotekMembership.count({
          where: { userId: targetUserId },
        });
        if (membership.user.isPlatformAdmin || totalMemberships > 1) {
          throw new AppError(
            403,
            "CROSS_TENANT_USER_PROTECTED",
            "Tidak dapat mengubah password/profil akun lintas-cabang atau admin platform dari halaman ini.",
          );
        }
      }

      await tx.user.update({
        where: { id: targetUserId },
        data: {
          ...(input.fullName !== undefined
            ? { fullName: input.fullName.trim() }
            : {}),
          ...(input.newPassword !== undefined
            ? { passwordHash: hashPassword(input.newPassword) }
            : {}),
        },
      });

      if (input.newPassword !== undefined) {
        await tx.authSession.updateMany({
          where: {
            userId: targetUserId,
            activeApotekId: ctx.apotek.id,
            revokedAt: null,
          },
          data: { revokedAt: new Date() },
        });
      }
    }

    if (input.isActive === false) {
      await tx.authSession.updateMany({
        where: { userId: targetUserId, activeApotekId: ctx.apotek.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
  });

  const all = await listTenantUsers(ctx);
  return all.find((u) => u.userId === targetUserId)!;
}

export async function changeOwnPassword(
  ctx: ApotekContext,
  rawCurrentToken: string | undefined,
  input: ChangePasswordInput,
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: ctx.user.id },
    select: { id: true, passwordHash: true, isActive: true },
  });

  if (!user || !user.isActive) {
    throw new AppError(404, "USER_NOT_FOUND", "Akun pengguna tidak ditemukan.");
  }

  if (!verifyPassword(input.currentPassword, user.passwordHash)) {
    throw new AppError(
      400,
      "INVALID_CURRENT_PASSWORD",
      "Password saat ini tidak sesuai.",
    );
  }

  const currentHash = rawCurrentToken
    ? hashSessionToken(rawCurrentToken)
    : undefined;

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { passwordHash: hashPassword(input.newPassword) },
    });

    await tx.authSession.updateMany({
      where: {
        userId: user.id,
        revokedAt: null,
        ...(currentHash ? { tokenHash: { not: currentHash } } : {}),
      },
      data: { revokedAt: new Date() },
    });
  });
}

export async function lookupFailedLoginAuditTarget(email: string): Promise<{
  apotekId: string;
  userId: string;
  userEmail: string;
  userRole: string;
} | null> {
  const normalized = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalized },
    select: {
      id: true,
      email: true,
      memberships: {
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
        take: 1,
        select: { apotekId: true, role: true },
      },
    },
  });

  const first = user?.memberships[0];
  if (!user || !first) return null;
  return {
    apotekId: first.apotekId,
    userId: user.id,
    userEmail: user.email,
    userRole: first.role,
  };
}
