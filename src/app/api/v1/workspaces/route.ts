import { NextResponse } from "next/server";
import { moduleRegistry } from "@/modules/registry";

export async function GET() {
  return NextResponse.json({
    data: moduleRegistry.map(({ key, name, route, design, activation, dependencies }) => ({
      key, name, route, design, activation, dependencies,
    })),
    count: moduleRegistry.length,
  });
}
