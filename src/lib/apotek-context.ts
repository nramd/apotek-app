import "server-only";
import type {
  ApotekRole,
  SubscriptionPlan,
  SubscriptionStatus,
} from "@prisma/client";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { AppError } from "@/lib/api/errors";
import { hashSessionToken } from "@/lib/auth/password";
import {
  hasRolePermission,
  isSubscriptionWriteAllowed,
  type PermissionKey,
} from "@/lib/auth/permissions";
import { prisma } from "@/lib/prisma";

export const SESSION_COOKIE_NAME = "apotek_session";

export type ApotekMembershipSummary = {
  apotekId: string;
  apotekCode: string;
  apotekName: string;
  role: ApotekRole;
};

export type ApotekContext = {
  apotek: {
    id: string;
    code: string;
    name: string;
    timezone: string;
    planCode: SubscriptionPlan;
    subscriptionStatus: SubscriptionStatus;
    subscriptionEndsAt: string | null;
    maxUsers: number;
  };
  warehouse: {
    id: string;
    name: string;
  };
  cashierSession: {
    id: string;
    code: string;
    openedAt: Date;
  } | null;
  userId: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    role: ApotekRole;
    isPlatformAdmin: boolean;
  };
  memberships: ApotekMembershipSummary[];
  isReadOnly: boolean;
};

/**
 * Mengambil konteks apotek aktif berdasarkan cookie sesi pengguna (`apotek_session`).
 * Mengisolasi seluruh query berdasarkan `activeApotekId` dan status langganan tenant.
 */
export const getApotekContext = cache(async (): Promise<ApotekContext> => {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value?.trim();

  if (!rawToken) {
    throw new AppError(401, "UNAUTHORIZED", "Silakan login terlebih dahulu.");
  }

  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();

  const authSession = await prisma.authSession.findUnique({
    where: { tokenHash },
    include: {
      user: {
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
                  timezone: true,
                  planCode: true,
                  subscriptionStatus: true,
                  subscriptionEndsAt: true,
                  maxUsers: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (
    !authSession ||
    authSession.revokedAt !== null ||
    authSession.expiresAt <= now ||
    !authSession.user.isActive
  ) {
    throw new AppError(
      401,
      "SESSION_INVALID",
      "Sesi login sudah berakhir atau tidak valid. Silakan login kembali.",
    );
  }

  const activeMembership =
    authSession.user.memberships.find(
      (m) => m.apotekId === authSession.activeApotekId,
    ) ?? authSession.user.memberships[0];

  if (!activeMembership) {
    throw new AppError(
      403,
      "NO_ACTIVE_MEMBERSHIP",
      "Akun Anda tidak memiliki akses ke apotek aktif mana pun.",
    );
  }

  const apotek = activeMembership.apotek;
  const isReadOnly = !isSubscriptionWriteAllowed({
    status: apotek.subscriptionStatus,
    endsAt: apotek.subscriptionEndsAt,
    now,
  });

  const [warehouse, cashierSession] = await Promise.all([
    prisma.warehouse.findFirst({
      where: {
        apotekId: apotek.id,
        isDefault: true,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
      },
    }),
    prisma.cashierSession.findFirst({
      where: {
        apotekId: apotek.id,
        isClosed: false,
      },
      orderBy: { openedAt: "desc" },
      select: {
        id: true,
        code: true,
        openedAt: true,
      },
    }),
  ]);

  if (!warehouse) {
    throw new AppError(
      500,
      "DEFAULT_WAREHOUSE_NOT_FOUND",
      `Gudang default aktif untuk apotek "${apotek.code}" belum tersedia.`,
    );
  }

  return {
    apotek: {
      id: apotek.id,
      code: apotek.code,
      name: apotek.name,
      timezone: apotek.timezone,
      planCode: apotek.planCode,
      subscriptionStatus: apotek.subscriptionStatus,
      subscriptionEndsAt: apotek.subscriptionEndsAt
        ? apotek.subscriptionEndsAt.toISOString()
        : null,
      maxUsers: apotek.maxUsers,
    },
    warehouse,
    cashierSession,
    userId: authSession.user.id,
    user: {
      id: authSession.user.id,
      email: authSession.user.email,
      fullName: authSession.user.fullName,
      role: activeMembership.role,
      isPlatformAdmin: authSession.user.isPlatformAdmin,
    },
    memberships: authSession.user.memberships.map((m) => ({
      apotekId: m.apotek.id,
      apotekCode: m.apotek.code,
      apotekName: m.apotek.name,
      role: m.role,
    })),
    isReadOnly,
  };
});

/**
 * Helper untuk Server Component halaman agar otomatis redirect ke `/login` bila belum terautentikasi.
 */
export async function getPageApotekContext(): Promise<ApotekContext> {
  try {
    return await getApotekContext();
  } catch (err) {
    if (err instanceof AppError && err.status === 401) {
      redirect("/login");
    }
    throw err;
  }
}

export function requireRole(ctx: ApotekContext, allowedRoles: ApotekRole[]) {
  if (!allowedRoles.includes(ctx.user.role)) {
    throw new AppError(
      403,
      "FORBIDDEN_ROLE",
      `Akses ditolak. Fitur ini membutuhkan peran ${allowedRoles.join(" atau ")}.`,
    );
  }
}

export function requirePermission(
  ctx: ApotekContext,
  permission: PermissionKey,
) {
  if (!hasRolePermission(ctx.user.role, permission)) {
    throw new AppError(
      403,
      "FORBIDDEN_PERMISSION",
      "Anda tidak memiliki izin untuk menjalankan aksi ini.",
    );
  }
}

export function requirePlatformAdmin(ctx: ApotekContext) {
  if (!ctx.user.isPlatformAdmin) {
    throw new AppError(
      403,
      "FORBIDDEN_PLATFORM_ADMIN",
      "Akses ditolak. Khusus Administrator Platform SaaS.",
    );
  }
}

export function requireActiveSubscriptionWrite(ctx: ApotekContext) {
  if (ctx.isReadOnly) {
    throw new AppError(
      402,
      "SUBSCRIPTION_READ_ONLY",
      "Langganan apotek sedang berstatus Read-Only atau masa aktif telah berakhir. Hubungi admin untuk perpanjangan.",
    );
  }
}

/**
 * Memastikan terdapat sesi kasir terbuka sebelum transaksi POS/pembelian dijalankan.
 */
export function requireOpenCashierSession(ctx: ApotekContext) {
  if (!ctx.cashierSession) {
    throw new AppError(
      409,
      "SESSION_CLOSED",
      "Tidak ada sesi kasir yang aktif. Buka sesi kasir terlebih dahulu.",
    );
  }
  return ctx.cashierSession;
}
