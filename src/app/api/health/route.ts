import { prisma } from "@/lib/prisma";

const STARTED_AT = Date.now();

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json(
      {
        status: "ok",
        db: "connected",
        uptimeSec: Math.floor((Date.now() - STARTED_AT) / 1000),
        timestamp: new Date().toISOString(),
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("[HEALTH_CHECK_ERROR]", error);
    return Response.json(
      {
        status: "error",
        db: "disconnected",
        timestamp: new Date().toISOString(),
      },
      { status: 503 },
    );
  }
}
