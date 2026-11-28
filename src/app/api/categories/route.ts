import { Prisma } from "@prisma/client";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { getApotekContext } from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { handleRouteError, ok } from "@/lib/api/response";
import { prisma } from "@/lib/prisma";

const createCategorySchema = z.object({
  name: z.string().trim().min(1, "Nama kategori wajib diisi").max(80),
});

export async function GET() {
  try {
    const ctx = await getApotekContext();
    const categories = await prisma.category.findMany({
      where: { apotekId: ctx.apotek.id },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    });
    return ok(categories);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const { name } = createCategorySchema.parse(await req.json());
    try {
      const created = await prisma.category.create({
        data: {
          apotekId: ctx.apotek.id,
          name,
        },
        select: { id: true, name: true },
      });
      return ok(created, { status: 201 });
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
