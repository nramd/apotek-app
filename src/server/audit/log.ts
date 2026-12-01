import "server-only";
import type { AuditAction, Prisma } from "@prisma/client";
import type { NextRequest } from "next/server";
import type { ApotekContext } from "@/lib/apotek-context";
import { getAuditActionMeta } from "@/lib/audit-labels";
import { prisma } from "@/lib/prisma";

export type AuditLogDto = {
  id: string;
  apotekId: string;
  userId: string | null;
  userEmail: string;
  userRole: string;
  action: AuditAction;
  entityType: string;
  entityId: string | null;
  summary: string;
  metadata: Prisma.JsonValue | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
};

function extractRequestMeta(req?: NextRequest | Request): {
  ipAddress: string | null;
  userAgent: string | null;
} {
  if (!req) return { ipAddress: null, userAgent: null };
  const fwd = req.headers.get("x-forwarded-for");
  const realIp = req.headers.get("x-real-ip");
  const ip = fwd ? fwd.split(",")[0]?.trim() || null : realIp?.trim() || null;
  const ua = req.headers.get("user-agent")?.slice(0, 200) ?? null;
  return { ipAddress: ip, userAgent: ua };
}

/**
 * Mencatat aktivitas sensitif secara append-only & defensif (tidak menggagalkan transaksi bisnis).
 */
export async function recordAuditLog(params: {
  apotekId: string;
  userId?: string | null;
  userEmail: string;
  userRole: string;
  action: AuditAction;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Prisma.InputJsonValue;
  req?: NextRequest | Request;
}) {
  try {
    const { ipAddress, userAgent } = extractRequestMeta(params.req);
    await prisma.auditLog.create({
      data: {
        apotekId: params.apotekId,
        userId: params.userId ?? null,
        userEmail: params.userEmail,
        userRole: params.userRole,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        summary: params.summary.slice(0, 500),
        ...(params.metadata !== undefined ? { metadata: params.metadata } : {}),
        ipAddress,
        userAgent,
      },
    });
  } catch (error) {
    console.error("[AUDIT_LOG_ERROR]", error);
  }
}

export async function listAuditLogs(
  ctx: ApotekContext,
  filters?: { action?: AuditAction; q?: string; limit?: number },
): Promise<{
  items: AuditLogDto[];
  summary: { totalLogs: number; criticalCount: number; loginCount: number };
}> {
  const limit = Math.min(300, Math.max(10, filters?.limit ?? 100));
  const q = filters?.q?.trim();

  const where: Prisma.AuditLogWhereInput = {
    apotekId: ctx.apotek.id,
    ...(filters?.action ? { action: filters.action } : {}),
    ...(q
      ? {
          OR: [
            { userEmail: { contains: q, mode: "insensitive" } },
            { summary: { contains: q, mode: "insensitive" } },
            { entityType: { contains: q, mode: "insensitive" } },
            { entityId: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const rows = await prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  let criticalCount = 0;
  let loginCount = 0;
  const items: AuditLogDto[] = rows.map((r) => {
    if (getAuditActionMeta(r.action).isCritical) criticalCount += 1;
    if (r.action === "AUTH_LOGIN") loginCount += 1;
    return {
      id: r.id,
      apotekId: r.apotekId,
      userId: r.userId,
      userEmail: r.userEmail,
      userRole: r.userRole,
      action: r.action,
      entityType: r.entityType,
      entityId: r.entityId,
      summary: r.summary,
      metadata: r.metadata,
      ipAddress: r.ipAddress,
      userAgent: r.userAgent,
      createdAt: r.createdAt.toISOString(),
    };
  });

  return {
    items,
    summary: {
      totalLogs: items.length,
      criticalCount,
      loginCount,
    },
  };
}
