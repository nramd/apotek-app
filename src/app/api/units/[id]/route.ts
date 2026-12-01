import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { unitCatalogSchema } from "@/lib/validation/master";
import { deleteUnitCatalog, updateUnitCatalog } from "@/server/master/mutations";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const ctx = await getApotekContext();
    const payload = unitCatalogSchema.parse(await req.json());
    return ok(await updateUnitCatalog(ctx, id, payload));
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
    return ok(await deleteUnitCatalog(ctx, id));
  } catch (error) {
    return handleRouteError(error);
  }
}
