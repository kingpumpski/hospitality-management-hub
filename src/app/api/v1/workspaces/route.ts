import { NextResponse } from "next/server";
import { moduleRegistry } from "@/modules/registry";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    data: moduleRegistry.map(({ key, name, route, design, activation, dependencies }) => ({
      key, name, route, design, activation, dependencies,
    })),
    count: moduleRegistry.length,
  });
}
