import { ContactType } from "@prisma/client";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok, okPage } from "@/lib/api/response";
import { contactInput, contactListQuery } from "@/lib/validation/contact";
import { createContact } from "@/server/contacts/mutations";
import { listContacts } from "@/server/contacts/queries";

export async function GET(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const sp = req.nextUrl.searchParams;
    const query = contactListQuery.parse({
      type: sp.get("type") || undefined,
      q: sp.get("q") ?? undefined,
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
    });
    const result = await listContacts(ctx, query);
    return okPage(result.items, result.meta);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requireActiveSubscriptionWrite(ctx);
    const body = await req.json();
    const input = contactInput.parse(body);
    requirePermission(
      ctx,
      input.contactType === ContactType.CUSTOMER
        ? "POS_OPERATE"
        : "MASTER_MANAGE",
    );
    const created = await createContact(ctx, input);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
