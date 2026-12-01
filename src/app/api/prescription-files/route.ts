import { PrescriptionFileHandlingStatus } from "@prisma/client";
import type { NextRequest } from "next/server";
import {
  getApotekContext,
  requireActiveSubscriptionWrite,
  requirePermission,
} from "@/lib/apotek-context";
import { handleRouteError, ok } from "@/lib/api/response";
import { prescriptionFileInput } from "@/lib/validation/prescription";
import {
  createPrescriptionFile,
  listPrescriptionFiles,
} from "@/server/prescriptions/files";

export async function GET(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    const sp = req.nextUrl.searchParams;
    const statusParam = sp.get("status");
    const data = await listPrescriptionFiles(ctx, {
      q: sp.get("q") ?? undefined,
      status:
        statusParam && statusParam in PrescriptionFileHandlingStatus
          ? (statusParam as PrescriptionFileHandlingStatus)
          : undefined,
    });
    return ok(data);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getApotekContext();
    requirePermission(ctx, "PRESCRIPTION_MANAGE");
    requireActiveSubscriptionWrite(ctx);
    const body = await req.json();
    const input = prescriptionFileInput.parse(body);
    const created = await createPrescriptionFile(ctx, input);
    return ok(created, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
