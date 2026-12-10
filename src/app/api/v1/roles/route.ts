import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import {
  createOrganizationRole,
  listOrganizationRoles,
  RoleInputError,
  RolePermissionEscalationError,
  UnknownRolePermissionError,
} from "@/lib/server/organization-role-service";
import {
  AccessDeniedError,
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
    const roles = await listOrganizationRoles(context);
    return NextResponse.json({ data: roles });
  } catch (error) {
    return accessError(error) ?? NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const tenantId = new URL(request.url).searchParams.get("tenantId") ?? undefined;
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "invalid_request_body" }, { status: 400 });
    }
    const value = body as Record<string, unknown>;
    if (typeof value.key !== "string" || typeof value.name !== "string" ||
        !Array.isArray(value.permissionCodes) ||
        value.permissionCodes.some((code) => typeof code !== "string")) {
      return NextResponse.json({ error: "invalid_request_body" }, { status: 400 });
    }
    const context = await requireTrustedTenantContext(tenantId);
    const role = await createOrganizationRole(context, {
      key: value.key,
      name: value.name,
      permissionCodes: value.permissionCodes as string[],
    }, request.headers.get("Idempotency-Key") ?? "");
    return NextResponse.json({ data: role }, { status: 201 });
  } catch (error) {
    const denied = accessError(error);
    if (denied) return denied;
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "invalid_request_body" }, { status: 400 });
    }
    if (error instanceof RoleInputError) {
      return NextResponse.json({ error: "invalid_role_input", field: error.field }, { status: 400 });
    }
    if (error instanceof RolePermissionEscalationError) {
      return NextResponse.json({ error: "permission_escalation_denied" }, { status: 403 });
    }
    if (error instanceof UnknownRolePermissionError) {
      return NextResponse.json({ error: "unknown_permission" }, { status: 422 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "role_key_conflict" }, { status: 409 });
    }
    return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }
}
