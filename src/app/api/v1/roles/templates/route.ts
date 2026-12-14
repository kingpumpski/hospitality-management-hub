import { NextResponse } from "next/server";
import { permissionCatalog, roleTemplates } from "@/security/permission-catalog";
import {
  AccessDeniedError,
  assertTenantAccess,
  requireTrustedTenantContext,
} from "@/lib/server/tenant-context";

export async function GET(request: Request) {
  try {
    const tenantId = new URL(request.url).searchParams.get("tenantId") ?? undefined;
    const context = await requireTrustedTenantContext(tenantId);
    assertTenantAccess(context, { permission: "organization.roles.view" });

    return NextResponse.json({
      data: {
        roles: roleTemplates
          .filter((role) => role.scope !== "PLATFORM")
          .map((role) => ({
            key: role.key,
            name: role.name,
            scope: role.scope,
            description: role.description,
            permissionCodes: role.permissionCodes,
          })),
        permissions: permissionCatalog
          .filter((permission) => permission.scope !== "platform")
          .map(({ code, description, module, scope }) => ({ code, description, module, scope })),
      },
    });
  } catch (error) {
    if (error instanceof AccessDeniedError) {
      if (error.reason === "unauthenticated") {
        return NextResponse.json({ error: "authentication_required" }, { status: 401 });
      }
      if (error.reason === "tenant_selection_required") {
        return NextResponse.json({ error: "tenant_selection_required" }, { status: 409 });
      }
      return NextResponse.json({ error: "access_denied" }, { status: 403 });
    }
    return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }
}
