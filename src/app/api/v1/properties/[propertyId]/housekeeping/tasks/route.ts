import { NextResponse } from "next/server";
import {
  createHousekeepingTask,
  HousekeepingTaskConflictError,
  InvalidHousekeepingTaskError,
  listHousekeepingTasks,
} from "@/lib/server/housekeeping-task-service";
import {
  AccessDeniedError,
  requireTrustedTenantContext,
} from "@/lib/server/tenant-context";
import type { HousekeepingTaskStatus } from "@/modules/housekeeping/task-policy";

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

const statuses: HousekeepingTaskStatus[] = [
  "PENDING", "ASSIGNED", "IN_PROGRESS", "BLOCKED",
  "COMPLETED", "INSPECTED", "REWORK_REQUIRED", "CANCELLED",
];

export async function GET(
  request: Request,
  { params }: { params: Promise<{ propertyId: string }> },
) {
  try {
    const [{ propertyId }, url] = await Promise.all([params, Promise.resolve(new URL(request.url))]);
    const rawLimit = url.searchParams.get("limit");
    const limit = rawLimit === null ? 50 : Number(rawLimit);
    const status = url.searchParams.get("status") ?? undefined;
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return NextResponse.json({ error: "invalid_limit" }, { status: 400 });
    }
    if (status && !statuses.includes(status as HousekeepingTaskStatus)) {
      return NextResponse.json({ error: "invalid_task_status" }, { status: 400 });
    }

    const context = await requireTrustedTenantContext(url.searchParams.get("tenantId") ?? undefined);
    const result = await listHousekeepingTasks(context, propertyId, {
      limit,
      ...(status ? { status: status as HousekeepingTaskStatus } : {}),
      ...(url.searchParams.get("cursor") ? { cursor: url.searchParams.get("cursor") as string } : {}),
    });
    if (!result) return NextResponse.json({ error: "property_not_found" }, { status: 404 });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof InvalidHousekeepingTaskError) {
      return NextResponse.json({ error: "invalid_task_cursor" }, { status: 400 });
    }
    return accessError(error) ?? NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ propertyId: string }> },
) {
  try {
    const [{ propertyId }, body] = await Promise.all([params, request.json().catch(() => null)]);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "invalid_json_body" }, { status: 400 });
    }
    const url = new URL(request.url);
    const context = await requireTrustedTenantContext(url.searchParams.get("tenantId") ?? undefined);
    const created = await createHousekeepingTask(context, propertyId, {
      roomId: typeof body.roomId === "string" ? body.roomId : "",
      taskType: typeof body.taskType === "string" ? body.taskType : "",
      ...(typeof body.priority === "string" ? { priority: body.priority as "LOW" | "NORMAL" | "HIGH" | "URGENT" } : {}),
      ...(typeof body.dueAt === "string" ? { dueAt: body.dueAt } : {}),
      requestId: request.headers.get("Idempotency-Key") ?? "",
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    if (error instanceof HousekeepingTaskConflictError) {
      return NextResponse.json({ error: "housekeeping_task_conflict", message: error.message }, { status: 409 });
    }
    if (error instanceof InvalidHousekeepingTaskError) {
      return NextResponse.json({ error: "invalid_housekeeping_task", message: error.message }, { status: 400 });
    }
    return accessError(error) ?? NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }
}
