import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { handleRouteError, ok } from "@/lib/api/response";
import { detectImageMagicExt } from "@/lib/image-magic";

const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "PURCHASING_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const formData = await req.formData();
    const entry = formData.get("file");

    if (!entry || !(entry instanceof File)) {
      throw new AppError(400, "FILE_REQUIRED", "File foto faktur wajib diunggah.");
    }

    const ext = MIME_TO_EXT[entry.type];
    if (!ext) {
      throw new AppError(
        400,
        "INVALID_FILE_TYPE",
        "Format gambar harus JPG, PNG, atau WEBP.",
      );
    }

    if (entry.size <= 0 || entry.size > MAX_SIZE_BYTES) {
      throw new AppError(
        400,
        "INVALID_FILE_SIZE",
        "Ukuran file harus antara 1 byte hingga 5 MB.",
      );
    }

    const buffer = Buffer.from(await entry.arrayBuffer());
    const detectedExt = detectImageMagicExt(buffer);
    if (!detectedExt) {
      throw new AppError(
        400,
        "INVALID_FILE_SIGNATURE",
        "Isi file tidak cocok dengan format gambar JPG, PNG, atau WEBP yang valid.",
      );
    }

    const uploadDir = path.join(process.cwd(), "storage", "uploads", "invoices");
    await mkdir(uploadDir, { recursive: true });

    const filename = `${ctx.apotek.id}_${randomUUID()}.${detectedExt}`;
    const targetPath = path.join(uploadDir, filename);
    await writeFile(targetPath, buffer);

    return ok({ url: `/api/uploads/invoice-image/${filename}`, filename }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
