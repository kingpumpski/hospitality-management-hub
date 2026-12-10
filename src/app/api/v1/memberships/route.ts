import { NextResponse } from "next/server";
import { InvalidMembershipCursorError, listOrganizationMembers } from "@/lib/server/organization-membership-service";
import {
  AccessDeniedError,
  requireTrustedTenantContext,
} from "@/lib/server/tenant-context";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const tenantId = url.searchParams.get("tenantId") ?? undefined;
    const rawLimit = url.searchParams.get("limit");
    const limit = rawLimit === null ? 25 : Number(rawLimit);
    const cursor = url.searchParams.get("cursor") ?? undefined;

    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return NextResponse.json({ error: "invalid_limit" }, { status: 400 });
    }
    if (cursor !== undefined && (cursor.length < 1 || cursor.length > 128)) {
      return NextResponse.json({ error: "invalid_cursor" }, { status: 400 });
    }

    const context = await requireTrustedTenantContext(tenantId);
    const result = await listOrganizationMembers(context, { limit, cursor });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof InvalidMembershipCursorError) {
      return NextResponse.json({ error: "invalid_cursor" }, { status: 400 });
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
    return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }
}
