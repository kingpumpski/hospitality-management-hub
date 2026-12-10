import { NextResponse } from "next/server";
import {
  InvalidHousekeepingCursorError,
  listHousekeepingRoomBoard,
} from "@/lib/server/housekeeping-room-board-service";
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
    const [{ propertyId }, url] = await Promise.all([
      params,
      Promise.resolve(new URL(request.url)),
    ]);
    const rawLimit = url.searchParams.get("limit");
    const limit = rawLimit === null ? 50 : Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return NextResponse.json({ error: "invalid_limit" }, { status: 400 });
    }

    const context = await requireTrustedTenantContext(
      url.searchParams.get("tenantId") ?? undefined,
    );
    const result = await listHousekeepingRoomBoard(
      context,
      propertyId,
      {
        limit,
        ...(url.searchParams.get("cursor")
          ? { cursor: url.searchParams.get("cursor") as string }
          : {}),
      },
    );
    if (!result) {
      return NextResponse.json({ error: "property_not_found" }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof InvalidHousekeepingCursorError) {
      return NextResponse.json({ error: "invalid_room_cursor" }, { status: 400 });
    }
    return accessError(error) ?? NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }
}
