import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { getAccessibleProperty } from "@/lib/server/property-service";
import {
  updateOrganizationProperty,
  PropertyUpdateConflictError,\n  PropertyNotFoundError,
} from "@/lib/server/property-update-service";
import { PropertyInputError } from "@/lib/server/property-write-service";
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

export async function GET(
  request: Request,
  { params }: { params: Promise<{ propertyId: string }> },
) {
  try {
    const [{ propertyId }, tenantId] = await Promise.all([
      params,
      Promise.resolve(new URL(request.url).searchParams.get("tenantId") ?? undefined),
    ]);
    const context = await requireTrustedTenantContext(tenantId);
    const property = await getAccessibleProperty(context, propertyId);
    if (!property) {
      return NextResponse.json({ error: "property_not_found" }, { status: 404 });
    }
    return NextResponse.json({ data: property });
  } catch (error) {
    return accessError(error) ?? NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ propertyId: string }> },
) {
  try {
    const [{ propertyId }, tenantId] = await Promise.all([
      params,
      Promise.resolve(new URL(request.url).searchParams.get("tenantId") ?? undefined),
    ]);
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "invalid_request_body" }, { status: 400 });
    }
    const value = body as Record<string, unknown>;
    const allowed = new Set(["name", "type", "address", "timezone"]);
    if (Object.keys(value).some((key) => !allowed.has(key)) ||
        (value.name !== undefined && typeof value.name !== "string") ||
        (value.type !== undefined && typeof value.type !== "string") ||
        (value.address !== undefined && value.address !== null && typeof value.address !== "string") ||
        (value.timezone !== undefined && typeof value.timezone !== "string")) {
      return NextResponse.json({ error: "invalid_request_body" }, { status: 400 });
    }

    const context = await requireTrustedTenantContext(tenantId);
    const property = await updateOrganizationProperty(
      context,
      propertyId,
      {
        ...(typeof value.name === "string" ? { name: value.name } : {}),
        ...(typeof value.type === "string" ? { type: value.type as "HOTEL" | "RESTAURANT" | "MIXED" } : {}),
        ...(value.address === null || typeof value.address === "string" ? { address: value.address } : {}),
        ...(typeof value.timezone === "string" ? { timezone: value.timezone } : {}),
      },
      request.headers.get("Idempotency-Key") ?? "",
    );
    if (!property) {
      return NextResponse.json({ error: "property_not_found" }, { status: 404 });
    }
    return NextResponse.json({ data: property });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "invalid_request_body" }, { status: 400 });
    }
    if (error instanceof PropertyNotFoundError) {\n      return NextResponse.json({ error: "property_not_found" }, { status: 404 });\n    }\n    if (error instanceof PropertyInputError) {
      return NextResponse.json({ error: "invalid_property_input", field: error.field }, { status: 400 });
    }
    if (error instanceof PropertyUpdateConflictError ||
        (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) {
      return NextResponse.json({ error: "idempotency_conflict" }, { status: 409 });
    }
    return accessError(error) ?? NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }
}
