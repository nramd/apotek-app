import "server-only";
import { cache } from "react";
import { AppError } from "@/lib/api/errors";
import { prisma } from "@/lib/prisma";

export type ApotekContext = {
  apotek: {
    id: string;
    code: string;
    name: string;
    timezone: string;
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
};

/**
 * Mengambil konteks apotek aktif, gudang default, dan sesi kasir terbuka terbaru.
 * Di-memo per request server menggunakan React.cache.
 */
export const getApotekContext = cache(async (): Promise<ApotekContext> => {
  const defaultCode = process.env.DEFAULT_APOTEK_CODE?.trim() || "APT-001";
  const userId = process.env.DEFAULT_USER_ID?.trim() || "dev-user-01";

  const apotek = await prisma.apotek.findUnique({
    where: { code: defaultCode },
    select: {
      id: true,
      code: true,
      name: true,
      timezone: true,
    },
  });

  if (!apotek) {
    throw new AppError(
      500,
      "APOTEK_NOT_CONFIGURED",
      `Apotek default "${defaultCode}" belum ditemukan. Jalankan seed database terlebih dahulu.`,
    );
  }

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
    apotek,
    warehouse,
    cashierSession,
    userId,
  };
});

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
