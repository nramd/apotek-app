import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { AppError } from "@/lib/api/errors";

export type PageMeta = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export function ok<T>(data: T, init?: ResponseInit): Response {
  return Response.json({ data }, init);
}

export function okPage<T>(data: T[], meta: PageMeta): Response {
  return Response.json({ data, meta });
}

function zodErrorToFieldErrors(error: ZodError): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_form";
    if (!fieldErrors[key]) {
      fieldErrors[key] = [];
    }
    fieldErrors[key].push(issue.message);
  }
  return fieldErrors;
}

/**
 * Memetakan ZodError, AppError, dan Prisma error menjadi respons JSON seragam.
 */
export function handleRouteError(error: unknown): Response {
  if (error instanceof ZodError) {
    return Response.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Data tidak valid",
          fieldErrors: zodErrorToFieldErrors(error),
        },
      },
      { status: 400 },
    );
  }

  if (error instanceof AppError) {
    return Response.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
      { status: error.status },
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return Response.json(
        {
          error: {
            code: "UNIQUE_CONFLICT",
            message: "Data dengan kode atau nilai unik tersebut sudah terdaftar.",
            details: { target: error.meta?.target },
          },
        },
        { status: 409 },
      );
    }

    if (error.code === "P2025") {
      return Response.json(
        {
          error: {
            code: "NOT_FOUND",
            message: "Data tidak ditemukan.",
          },
        },
        { status: 404 },
      );
    }

    if (error.code === "P2003") {
      return Response.json(
        {
          error: {
            code: "FOREIGN_KEY_CONFLICT",
            message: "Relasi data tidak valid atau masih digunakan oleh transaksi lain.",
          },
        },
        { status: 409 },
      );
    }
  }

  console.error("[API_UNHANDLED_ERROR]", error);
  return Response.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "Terjadi kesalahan pada server.",
      },
    },
    { status: 500 },
  );
}
