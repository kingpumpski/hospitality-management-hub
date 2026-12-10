import { NextResponse } from "next/server";
import { getAccessibleProperty } from "@/lib/server/property-service";
import {
  AccessDeniedError,
  requireTrustedTenantContext,
} from "@/lib/server/tenant-context";

export const dynamic = "force-dynamic";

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
