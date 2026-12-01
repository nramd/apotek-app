import type { NextRequest } from "next/server";
import { getApotekContext } from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { customerCategorySchema } from "@/lib/validation/master";
import { createCustomerCategory } from "@/server/master/mutations";
import { listCustomerCategories } from "@/server/master/queries";

export async function GET() {
  try {
    const ctx = await getApotekContext();
    return ok(await listCustomerCategories(ctx));
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const payload = customerCategorySchema.parse(await req.json());
    return ok(await createCustomerCategory(ctx, payload), { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
