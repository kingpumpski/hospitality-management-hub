import { NextResponse } from "next/server";
import {
  HousekeepingTaskConflictError,
  HousekeepingTaskNotFoundError,
  InvalidHousekeepingTaskError,
  transitionHousekeepingTaskRecord,
} from "@/lib/server/housekeeping-task-service";
import {
  AccessDeniedError,
  requireTrustedTenantContext,
} from "@/lib/server/tenant-context";
import type { HousekeepingTaskStatus } from "@/modules/housekeeping/task-policy";

const statuses: HousekeepingTaskStatus[] = [
  "PENDING", "ASSIGNED", "IN_PROGRESS", "BLOCKED",
  "COMPLETED", "INSPECTED", "REWORK_REQUIRED", "CANCELLED",
];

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

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ propertyId: string; taskId: string }> },
) {
  try {
    const [{ propertyId, taskId }, body] = await Promise.all([params, request.json().catch(() => null)]);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "invalid_json_body" }, { status: 400 });
    }
    if (typeof body.nextStatus !== "string" || !statuses.includes(body.nextStatus as HousekeepingTaskStatus)) {
      return NextResponse.json({ error: "invalid_task_status" }, { status: 400 });
    }
    // Do not coerce absent/null/string versions: Number(null) would silently
    // become zero and allow a caller to omit the optimistic concurrency token.
    if (typeof body.expectedVersion !== "number" ||
        !Number.isSafeInteger(body.expectedVersion) || body.expectedVersion < 0) {
      return NextResponse.json({ error: "invalid_expected_version" }, { status: 400 });
    }

    const url = new URL(request.url);
    const context = await requireTrustedTenantContext(url.searchParams.get("tenantId") ?? undefined);
    const updated = await transitionHousekeepingTaskRecord(context, propertyId, taskId, {
      nextStatus: body.nextStatus as HousekeepingTaskStatus,
      expectedVersion: body.expectedVersion,
      ...(typeof body.assignedToIdentityId === "string" ? { assignedToIdentityId: body.assignedToIdentityId } : {}),
      ...(typeof body.reason === "string" ? { reason: body.reason } : {}),
      requestId: request.headers.get("Idempotency-Key") ?? "",
    });
    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof HousekeepingTaskNotFoundError) {
      return NextResponse.json({ error: "housekeeping_task_not_found" }, { status: 404 });
    }
    if (error instanceof HousekeepingTaskConflictError) {
      return NextResponse.json({ error: "housekeeping_task_conflict", message: error.message }, { status: 409 });
    }
    if (error instanceof InvalidHousekeepingTaskError) {
      return NextResponse.json({ error: "invalid_housekeeping_task", message: error.message }, { status: 400 });
    }
    return accessError(error) ?? NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }
}
