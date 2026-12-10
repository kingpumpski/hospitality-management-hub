import { NextResponse } from "next/server";
import { prisma } from "@/lib/server/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRaw\`SELECT 1\`;
    return NextResponse.json({
      status: "ok",
      components: { application: "ok", database: "ok" },
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      {
        status: "degraded",
        components: {
          application: "ok",
          database: "unavailable",
        },
        timestamp: new Date().toISOString(),
      },
      { status: 503 },
    );
  }
}
