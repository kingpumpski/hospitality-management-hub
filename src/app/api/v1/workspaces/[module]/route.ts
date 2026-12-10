import { NextResponse } from "next/server";
import { getModule } from "@/modules/registry";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ module: string }> },
) {
  const { module: moduleKey } = await params;
  const manifest = getModule(moduleKey as Parameters<typeof getModule>[0]);
  if (!manifest) {
    return NextResponse.json({ error: "workspace_not_found" }, { status: 404 });
  }

  return NextResponse.json({
    key: manifest.key,
    name: manifest.name,
    route: manifest.route,
    design: manifest.design,
    activation: manifest.activation,
    businessTypes: manifest.businessTypes,
    dependencies: manifest.dependencies,
    permissions: manifest.permissions,
    operationalState: "not_enabled",
    dataAccess: "authenticated_service_required",
  });
}
