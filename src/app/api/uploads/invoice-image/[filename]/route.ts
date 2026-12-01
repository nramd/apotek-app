import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import {
  getApotekContext,
  requirePermission,
} from "@/lib/apotek-context";
import { AppError } from "@/lib/api/errors";
import { handleRouteError } from "@/lib/api/response";

const SAFE_FILENAME_RE = /^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/;
const EXT_TO_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ filename: string }> },
) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "PURCHASING_MANAGE");
    const { filename } = await context.params;

    if (!SAFE_FILENAME_RE.test(filename) || !filename.startsWith(`${ctx.apotek.id}_`)) {
      throw new AppError(404, "FILE_NOT_FOUND", "Foto faktur tidak ditemukan.");
    }

    const filePath = path.join(
      process.cwd(),
      "storage",
      "uploads",
      "invoices",
      filename,
    );

    let data: Buffer;
    try {
      data = await readFile(filePath);
    } catch {
      throw new AppError(404, "FILE_NOT_FOUND", "Foto faktur tidak ditemukan.");
    }

    const ext = path.extname(filename).slice(1).toLowerCase();
    return new NextResponse(new Uint8Array(data), {
      status: 200,
      headers: {
        "Content-Type": EXT_TO_MIME[ext] ?? "application/octet-stream",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
