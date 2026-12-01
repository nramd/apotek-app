import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { finalizeStockOpname } from "@/server/inventory/mutations";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const ctx = await getApotekContext();
    return ok(await finalizeStockOpname(ctx, id));
  } catch (error) {
    return handleRouteError(error);
  }
}
