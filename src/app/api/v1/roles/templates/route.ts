import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import {
  canInstantiateRoleTemplate,
  getRoleTemplate,
  permissionCatalog,
  roleTemplates,
} from "@/security/permission-catalog";
import {
  createOrganizationRole,
  RoleInputError,
  RolePermissionEscalationError,
  UnknownRolePermissionError,
} from "@/lib/server/organization-role-service";
import {
  AccessDeniedError,
  assertTenantAccess,
  requireTrustedTenantContext,
} from "@/lib/server/tenant-context";

function accessError(error: unknown) {
  if (!(error instanceof AccessDeniedError)) return null;
  if (error.reason === "unauthenticated") {
    return NextResponse.json({ error: "authentication_required" }, { status: 401 });
  }
  if (error.reason === "tenant_selection_required") {
    return NextResponse.json({ error: "tenant_selection_required" }, { status: 409 });
  }
  return NextResponse.json({ error: "access_denied" }, { status: 403 });
}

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
            canInstantiate: role.scope === "ORGANIZATION" &&
              canInstantiateRoleTemplate(context.permissions, role.key),
          })),
        permissions: permissionCatalog
          .filter((permission) => permission.scope !== "platform")
          .map(({ code, description, module, scope }) => ({ code, description, module, scope })),
      },
    });
  } catch (error) {
    return accessError(error) ?? NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const tenantId = new URL(request.url).searchParams.get("tenantId") ?? undefined;
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        typeof (body as Record<string, unknown>).templateKey !== "string") {
      return NextResponse.json({ error: "invalid_request_body" }, { status: 400 });
    }
    const templateKey = (body as { templateKey: string }).templateKey;
    const context = await requireTrustedTenantContext(tenantId);
    assertTenantAccess(context, { permission: "organization.roles.manage" });
    const template = getRoleTemplate(templateKey);
    if (!template) return NextResponse.json({ error: "unknown_role_template" }, { status: 404 });
    if (template.scope !== "ORGANIZATION") {
      return NextResponse.json({ error: "role_template_requires_property_or_platform_assignment" }, { status: 422 });
    }
    if (!canInstantiateRoleTemplate(context.permissions, templateKey)) {
      return NextResponse.json({ error: "permission_escalation_denied" }, { status: 403 });
    }
    const role = await createOrganizationRole(context, {
      key: template.key,
      name: template.name,
      permissionCodes: [...template.permissionCodes],
    }, request.headers.get("Idempotency-Key") ?? "");
    return NextResponse.json({ data: role }, { status: 201 });
  } catch (error) {
    const denied = accessError(error);
    if (denied) return denied;
    if (error instanceof SyntaxError) return NextResponse.json({ error: "invalid_request_body" }, { status: 400 });
    if (error instanceof RoleInputError) return NextResponse.json({ error: "invalid_role_input", field: error.field }, { status: 400 });
    if (error instanceof RolePermissionEscalationError) return NextResponse.json({ error: "permission_escalation_denied" }, { status: 403 });
    if (error instanceof UnknownRolePermissionError) return NextResponse.json({ error: "unknown_permission" }, { status: 422 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "role_key_conflict" }, { status: 409 });
    }
    return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }
}
