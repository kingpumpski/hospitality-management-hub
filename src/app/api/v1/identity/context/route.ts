import { NextResponse } from "next/server";
import {
  AccessDeniedError,
  requireTrustedTenantContext,
} from "@/lib/server/tenant-context";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const tenantId = new URL(request.url).searchParams.get("tenantId") ?? undefined;
    const context = await requireTrustedTenantContext(tenantId);
    return NextResponse.json({
      data: {
        subjectId: context.subjectId,
        tenantId: context.tenantId,
        propertyIds: context.propertyIds,
        permissions: context.permissions,
        propertyPermissions: context.propertyPermissions ?? {},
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
