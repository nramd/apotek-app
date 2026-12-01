import { Prisma } from "@prisma/client";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { handleRouteError, ok } from "@/lib/api/response";
import { prisma } from "@/lib/prisma";
import { categorySchema } from "@/lib/validation/master";
import { listCategories } from "@/server/master/queries";

export async function GET() {
  try {
    const ctx = await getApotekContext();
    const categories = await listCategories(ctx);
    return ok(categories);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "MASTER_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const { name } = categorySchema.parse(await req.json());
    try {
      const created = await prisma.category.create({
        data: {
          apotekId: ctx.apotek.id,
          name,
        },
        select: { id: true, name: true },
      });
      return ok({ ...created, productCount: 0 }, { status: 201 });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new AppError(
          409,
          "CATEGORY_DUPLICATE",
          `Kategori "${name}" sudah terdaftar.`,
        );
      }
      throw error;
    }
  } catch (error) {
    return handleRouteError(error);
  }
}
