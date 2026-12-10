import { NextResponse } from "next/server";
import { listAccessibleProperties } from "@/lib/server/property-service";
import {
  AccessDeniedError,
  requireTrustedTenantContext,
} from "@/lib/server/tenant-context";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const context = await requireTrustedTenantContext();
    const properties = await listAccessibleProperties(context);
    return NextResponse.json({ data: properties });
  } catch (error) {
    if (error instanceof AccessDeniedError) {
      const status = error.reason === "unauthenticated" ||
        error.reason === "identity_provider_not_configured" ? 401 : 403;
      return NextResponse.json({ error: status === 401 ? "authentication_required" : "access_denied" }, { status });
    }
    return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }
}
