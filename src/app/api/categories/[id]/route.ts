import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { categorySchema } from "@/lib/validation/master";
import { deleteCategory, updateCategory } from "@/server/master/mutations";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const ctx = await getApotekContext();
    const payload = categorySchema.parse(await req.json());
    const data = await updateCategory(ctx, id, payload);
    return ok(data);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const ctx = await getApotekContext();
    const data = await deleteCategory(ctx, id);
    return ok(data);
  } catch (error) {
    return handleRouteError(error);
  }
}
