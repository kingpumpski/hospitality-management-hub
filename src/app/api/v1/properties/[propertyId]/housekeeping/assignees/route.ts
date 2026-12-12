import { NextResponse } from "next/server";
import { listHousekeepingAssignees } from "@/lib/server/housekeeping-task-service";
import {
  AccessDeniedError,
  requireTrustedTenantContext,
} from "@/lib/server/tenant-context";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ propertyId: string }> },
) {
  try {
    const [{ propertyId }, url] = await Promise.all([
      params,
      Promise.resolve(new URL(request.url)),
    ]);
    const context = await requireTrustedTenantContext(url.searchParams.get("tenantId") ?? undefined);
    const result = await listHousekeepingAssignees(context, propertyId);
    return NextResponse.json(result);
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
