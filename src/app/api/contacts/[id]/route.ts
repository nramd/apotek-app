import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { contactInput } from "@/lib/validation/contact";
import { softDeleteContact, updateContact } from "@/server/contacts/mutations";
import { getContactDetail } from "@/server/contacts/queries";

export async function GET(
  _req: NextRequest,
  ctxRoute: RouteContext<"/api/contacts/[id]">,
) {
  try {
    const { id } = await ctxRoute.params;
    const ctx = await getApotekContext();
    const contact = await getContactDetail(ctx, id);
    return ok(contact);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PUT(
  req: NextRequest,
  ctxRoute: RouteContext<"/api/contacts/[id]">,
) {
  try {
    const { id } = await ctxRoute.params;
    const ctx = await getApotekContext();
    requirePermission(ctx, "MASTER_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const body = await req.json();
    const input = contactInput.parse(body);
    const updated = await updateContact(ctx, id, input);
    return ok(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  ctxRoute: RouteContext<"/api/contacts/[id]">,
) {
  try {
    const { id } = await ctxRoute.params;
    const ctx = await getApotekContext();
    requirePermission(ctx, "MASTER_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    await softDeleteContact(ctx, id);
    return new Response(null, { status: 204 });
  } catch (error) {
    return handleRouteError(error);
  }
}
