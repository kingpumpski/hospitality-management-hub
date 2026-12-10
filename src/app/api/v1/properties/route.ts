import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { listAccessibleProperties } from "@/lib/server/property-service";
import {
  createOrganizationProperty,
  PropertyInputError,
} from "@/lib/server/property-write-service";
import {
  AccessDeniedError,
  requireTrustedTenantContext,
} from "@/lib/server/tenant-context";

export async function GET(request: Request) {
  try {
    const tenantId = new URL(request.url).searchParams.get("tenantId") ?? undefined;
    const context = await requireTrustedTenantContext(tenantId);
    const properties = await listAccessibleProperties(context);
    return NextResponse.json({ data: properties });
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

export async function POST(request: Request) {
  try {
    const tenantId = new URL(request.url).searchParams.get("tenantId") ?? undefined;
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "invalid_request_body" }, { status: 400 });
    }
    const value = body as Record<string, unknown>;
    if (
      typeof value.name !== "string" ||
      typeof value.type !== "string" ||
      typeof value.timezone !== "string" ||
      (value.address !== undefined && typeof value.address !== "string")
    ) {
      return NextResponse.json({ error: "invalid_request_body" }, { status: 400 });
    }
    const idempotencyKey = request.headers.get("Idempotency-Key") ?? "";
    const context = await requireTrustedTenantContext(tenantId);
    const property = await createOrganizationProperty(context, {
      name: value.name,
      type: value.type as "HOTEL" | "RESTAURANT" | "MIXED",
      timezone: value.timezone,
      ...(typeof value.address === "string" ? { address: value.address } : {}),
    }, idempotencyKey);
    return NextResponse.json({ data: property }, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "invalid_request_body" }, { status: 400 });
    }
    if (error instanceof PropertyInputError) {
      return NextResponse.json({ error: "invalid_property_input", field: error.field }, { status: 400 });
    }
    if (error instanceof AccessDeniedError) {
      if (error.reason === "unauthenticated") {
        return NextResponse.json({ error: "authentication_required" }, { status: 401 });
      }
      if (error.reason === "tenant_selection_required") {
        return NextResponse.json({ error: "tenant_selection_required" }, { status: 409 });
      }
      return NextResponse.json({ error: "access_denied" }, { status: 403 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "idempotency_conflict" }, { status: 409 });
    }
    return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }
}

