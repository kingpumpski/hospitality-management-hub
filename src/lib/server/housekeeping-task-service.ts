import "server-only";

import { randomUUID } from "node:crypto";
import { deriveRoomReadiness, type ReadinessTaskStatus, type RoomReadinessStatus } from "@/modules/housekeeping/room-readiness-policy";
import { withAuditedTransaction } from "@/lib/server/audited-transaction";
import { withTenantDatabaseContext } from "@/lib/server/tenant-database";
import {
  assertTenantAccess,
  type TrustedTenantContext,
} from "@/lib/server/tenant-context";
import {
  transitionHousekeepingTask,
  validateHousekeepingTask,
  type HousekeepingActorRole,
  type HousekeepingTask as PolicyTask,
  type HousekeepingTaskStatus,
} from "@/modules/housekeeping/task-policy";

export class HousekeepingTaskNotFoundError extends Error {
  constructor() {
    super("Housekeeping task not found");
    this.name = "HousekeepingTaskNotFoundError";
  }
}

export class HousekeepingTaskConflictError extends Error {
  constructor(message = "Housekeeping task changed; reload and retry") {
    super(message);
    this.name = "HousekeepingTaskConflictError";
  }
}

export class InvalidHousekeepingTaskError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidHousekeepingTaskError";
  }
}

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error &&
    (error as { code?: unknown }).code === "P2002";
}

const priorities = ["LOW", "NORMAL", "HIGH", "URGENT"] as const;
type Priority = (typeof priorities)[number];

function toPolicyTask(task: {
  id: string;
  organizationId: string;
  propertyId: string;
  roomId: string;
  taskType: string;
  status: string;
  assignedToIdentityId: string | null;
  dueAt: Date | null;
  createdAt: Date;
  completedAt: Date | null;
  completedByIdentityId: string | null;
  inspectedAt: Date | null;
  inspectedByIdentityId: string | null;
  blockReason: string | null;
  reworkReason: string | null;
}): PolicyTask {
  return {
    id: task.id,
    organizationId: task.organizationId,
    propertyId: task.propertyId,
    roomId: task.roomId,
    taskType: task.taskType,
    status: task.status as HousekeepingTaskStatus,
    assignedTo: task.assignedToIdentityId,
    ...(task.dueAt ? { dueAt: task.dueAt.toISOString() } : {}),
    createdAt: task.createdAt.toISOString(),
    ...(task.completedAt ? { completedAt: task.completedAt.toISOString() } : {}),
    ...(task.completedByIdentityId ? { completedBy: task.completedByIdentityId } : {}),
    ...(task.inspectedAt ? { inspectedAt: task.inspectedAt.toISOString() } : {}),
    ...(task.inspectedByIdentityId ? { inspectedBy: task.inspectedByIdentityId } : {}),
    ...(task.blockReason ? { blockReason: task.blockReason } : {}),
    ...(task.reworkReason ? { reworkReason: task.reworkReason } : {}),
  };
}

export async function listHousekeepingTasks(
  context: TrustedTenantContext,
  propertyId: string,
  options: { limit?: number; cursor?: string; status?: HousekeepingTaskStatus } = {},
) {
  assertTenantAccess(context, { permission: "housekeeping.tasks.view", propertyId });
  const limit = Math.min(100, Math.max(1, Math.trunc(options.limit ?? 50) || 50));

  return withTenantDatabaseContext(context.tenantId, async (transaction) => {
    const property = await transaction.property.findFirst({
      where: { id: propertyId, organizationId: context.tenantId },
      select: { id: true, name: true },
    });
    if (!property) return null;

    if (options.cursor) {
      const cursor = await transaction.housekeepingTask.findFirst({
        where: { id: options.cursor, propertyId, organizationId: context.tenantId },
        select: { id: true },
      });
      if (!cursor) throw new InvalidHousekeepingTaskError("Invalid housekeeping task cursor.");
    }

    const rows = await transaction.housekeepingTask.findMany({
      where: {
        organizationId: context.tenantId,
        propertyId,
        ...(options.status ? { status: options.status } : {}),
      },
      ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
      take: limit + 1,
      orderBy: [{ dueAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        propertyId: true,
        roomId: true,
        taskType: true,
        status: true,
        priority: true,
        assignedToIdentityId: true,
        dueAt: true,
        createdAt: true,
        updatedAt: true,
        completedAt: true,
        completedByIdentityId: true,
        inspectedAt: true,
        inspectedByIdentityId: true,
        blockReason: true,
        reworkReason: true,
        version: true,
        room: { select: { number: true, floor: true, status: true } },
      },
    });

    const pageRows = rows.slice(0, limit);
    const roomIds = [...new Set(pageRows.map((row) => row.roomId))];
    const readinessTasks = roomIds.length
      ? await transaction.housekeepingTask.findMany({
          where: { organizationId: context.tenantId, propertyId, roomId: { in: roomIds } },
          select: { roomId: true, status: true },
        })
      : [];
    const taskStatusesByRoom = new Map<string, ReadinessTaskStatus[]>();
    for (const task of readinessTasks) {
      const statusesForRoom = taskStatusesByRoom.get(task.roomId) ?? [];
      statusesForRoom.push(task.status as ReadinessTaskStatus);
      taskStatusesByRoom.set(task.roomId, statusesForRoom);
    }
    const baseStatusByRoom = new Map<string, RoomReadinessStatus>();
    for (const row of pageRows) baseStatusByRoom.set(row.roomId, row.room.status as RoomReadinessStatus);
    const roomReadiness = [...baseStatusByRoom].map(([roomId, currentStatus]) => ({
      roomId,
      status: deriveRoomReadiness(currentStatus, taskStatusesByRoom.get(roomId) ?? []),
    }));

    const hasMore = rows.length > limit;
    return {
      property,
      data: pageRows,
      roomReadiness,
      page: {
        limit,
        hasMore,
        nextCursor: hasMore ? rows[limit - 1]?.id ?? null : null,
      },
    };
  });
}

export async function createHousekeepingTask(
  context: TrustedTenantContext,
  propertyId: string,
  input: {
    roomId: string;
    taskType: string;
    priority?: Priority;
    dueAt?: string;
    requestId: string;
  },
) {
  const taskType = input.taskType.trim();
  if (!input.requestId.trim() || input.requestId.length > 200) {
    throw new InvalidHousekeepingTaskError("A valid Idempotency-Key is required.");
  }
  if (input.roomId.length > 256) {
    throw new InvalidHousekeepingTaskError("Invalid room identifier.");
  }
  if (!taskType || taskType.length > 80) {
    throw new InvalidHousekeepingTaskError("Task type must contain 1 to 80 characters.");
  }
  const priority = input.priority ?? "NORMAL";
  if (!priorities.includes(priority)) {
    throw new InvalidHousekeepingTaskError("Invalid task priority.");
  }
  const dueAt = input.dueAt ? new Date(input.dueAt) : undefined;
  if (input.dueAt && (!Number.isFinite(dueAt?.getTime()) || !/(?:Z|[+-]\d{2}:\d{2})$/.test(input.dueAt))) {
    throw new InvalidHousekeepingTaskError("Due time must be an ISO timestamp with an explicit timezone.");
  }

  const taskId = randomUUID();
  const createdAt = new Date();
  const policyTask: PolicyTask = {
    id: taskId,
    organizationId: context.tenantId,
    propertyId,
    roomId: input.roomId,
    taskType,
    status: "PENDING",
    assignedTo: null,
    ...(input.dueAt ? { dueAt: input.dueAt } : {}),
    createdAt: createdAt.toISOString(),
  };
  const validationErrors = validateHousekeepingTask(policyTask);
  if (validationErrors.length) throw new InvalidHousekeepingTaskError(validationErrors.join(" "));

  try {
    return await withAuditedTransaction(context, {
    permission: "housekeeping.tasks.create",
    propertyId,
    action: "housekeeping.task.created",
    entityType: "HousekeepingTask",
    entityId: taskId,
    requestId: input.requestId,
    metadata: { propertyId, roomId: input.roomId, taskType, priority },
    eventType: "housekeeping.task.created",
    aggregateType: "HousekeepingTask",
    aggregateId: taskId,
    dedupeKey: `ghop:housekeeping:create:${context.tenantId}:${input.requestId}`,
    payload: { taskId, propertyId, roomId: input.roomId, status: "PENDING" },
  }, async (transaction) => {
    const room = await transaction.room.findFirst({
      where: { id: input.roomId, propertyId },
      select: { id: true },
    });
    if (!room) throw new InvalidHousekeepingTaskError("Room does not belong to this property.");

    return transaction.housekeepingTask.create({
      data: {
        id: taskId,
        organizationId: context.tenantId,
        propertyId,
        roomId: input.roomId,
        taskType,
        priority,
        ...(dueAt ? { dueAt } : {}),
        createdByIdentityId: context.subjectId,
      },
      select: {
        id: true,
        propertyId: true,
        roomId: true,
        taskType: true,
        status: true,
        priority: true,
        assignedToIdentityId: true,
        dueAt: true,
        createdAt: true,
        updatedAt: true,
        version: true,
      },
    });
  });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new HousekeepingTaskConflictError("Idempotency key has already been used.");
    }
    throw error;
  }
}

function transitionPermission(nextStatus: HousekeepingTaskStatus): {
  permission: string;
  role: HousekeepingActorRole;
} {
  if (nextStatus === "ASSIGNED" || nextStatus === "CANCELLED") {
    return { permission: "housekeeping.tasks.assign", role: "SUPERVISOR" };
  }
  if (nextStatus === "INSPECTED" || nextStatus === "REWORK_REQUIRED") {
    return { permission: "housekeeping.tasks.inspect", role: "INSPECTOR" };
  }
  return { permission: "housekeeping.tasks.execute", role: "ASSIGNEE" };
}

export async function transitionHousekeepingTaskRecord(
  context: TrustedTenantContext,
  propertyId: string,
  taskId: string,
  input: {
    nextStatus: HousekeepingTaskStatus;
    expectedVersion: number;
    assignedToIdentityId?: string;
    reason?: string;
    requestId: string;
  },
) {
  if (!input.requestId.trim() || input.requestId.length > 200) {
    throw new InvalidHousekeepingTaskError("A valid Idempotency-Key is required.");
  }
  if (input.assignedToIdentityId && input.assignedToIdentityId.length > 256) {
    throw new InvalidHousekeepingTaskError("Invalid assignee identifier.");
  }
  if (input.reason && input.reason.trim().length > 500) {
    throw new InvalidHousekeepingTaskError("Task reason must not exceed 500 characters.");
  }
  if (!Number.isInteger(input.expectedVersion) || input.expectedVersion < 0) {
    throw new InvalidHousekeepingTaskError("A valid task version is required.");
  }

  const required = transitionPermission(input.nextStatus);
  assertTenantAccess(context, { permission: required.permission, propertyId });

  try {
    return await withAuditedTransaction(context, {
    permission: required.permission,
    propertyId,
    action: "housekeeping.task.transitioned",
    entityType: "HousekeepingTask",
    entityId: taskId,
    requestId: input.requestId,
    metadata: { propertyId, nextStatus: input.nextStatus, expectedVersion: input.expectedVersion },
    eventType: "housekeeping.task.transitioned",
    aggregateType: "HousekeepingTask",
    aggregateId: taskId,
    dedupeKey: `ghop:housekeeping:transition:${context.tenantId}:${taskId}:${input.requestId}`,
    payload: { taskId, propertyId, nextStatus: input.nextStatus },
  }, async (transaction) => {
    const task = await transaction.housekeepingTask.findFirst({
      where: { id: taskId, organizationId: context.tenantId, propertyId },
    });
    if (!task) throw new HousekeepingTaskNotFoundError();
    if (task.version !== input.expectedVersion) throw new HousekeepingTaskConflictError();

    if (input.nextStatus === "ASSIGNED") {
      if (!input.assignedToIdentityId) {
        throw new InvalidHousekeepingTaskError("An active property member must be selected for assignment.");
      }
      const now = new Date();
      const target = await transaction.propertyMembership.findFirst({
        where: {
          propertyId,
          status: "ACTIVE",
          startedAt: { lte: now },
          OR: [{ endedAt: null }, { endedAt: { gt: now } }],
          organizationMembership: {
            organizationId: context.tenantId,
            identityId: input.assignedToIdentityId,
            status: "ACTIVE",
            startedAt: { lte: now },
            OR: [{ endedAt: null }, { endedAt: { gt: now } }],
          },
        },
        select: { id: true },
      });
      if (!target) throw new InvalidHousekeepingTaskError("Assignee is not an active member of this property.");
    }

    const nowIso = new Date().toISOString();
    const transitioned = transitionHousekeepingTask(
      toPolicyTask(task),
      input.nextStatus,
      { id: context.subjectId, role: required.role },
      nowIso,
      {
        ...(input.assignedToIdentityId ? { assignedTo: input.assignedToIdentityId } : {}),
        ...(input.reason ? { reason: input.reason } : {}),
      },
    );

    const updated = await transaction.housekeepingTask.updateMany({
      where: {
        id: taskId,
        organizationId: context.tenantId,
        propertyId,
        version: input.expectedVersion,
      },
      data: {
        status: transitioned.status,
        assignedToIdentityId: transitioned.assignedTo,
        completedAt: transitioned.completedAt ? new Date(transitioned.completedAt) : null,
        completedByIdentityId: transitioned.completedBy ?? null,
        inspectedAt: transitioned.inspectedAt ? new Date(transitioned.inspectedAt) : null,
        inspectedByIdentityId: transitioned.inspectedBy ?? null,
        blockReason: transitioned.blockReason ?? null,
        reworkReason: transitioned.reworkReason ?? null,
        version: { increment: 1 },
      },
    });
    if (updated.count !== 1) throw new HousekeepingTaskConflictError();

    return transaction.housekeepingTask.findUniqueOrThrow({
      where: { id: taskId },
      select: {
        id: true,
        propertyId: true,
        roomId: true,
        taskType: true,
        status: true,
        priority: true,
        assignedToIdentityId: true,
        dueAt: true,
        createdAt: true,
        updatedAt: true,
        completedAt: true,
        completedByIdentityId: true,
        inspectedAt: true,
        inspectedByIdentityId: true,
        blockReason: true,
        reworkReason: true,
        version: true,
      },
    });
  });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new HousekeepingTaskConflictError("Idempotency key has already been used.");
    }
    throw error;
  }
}


export async function listHousekeepingAssignees(
  context: TrustedTenantContext,
  propertyId: string,
) {
  assertTenantAccess(context, { permission: "housekeeping.tasks.assign", propertyId });
  return withTenantDatabaseContext(context.tenantId, async (transaction) => {
    const now = new Date();
    const memberships = await transaction.propertyMembership.findMany({
      where: {
        propertyId,
        status: "ACTIVE",
        startedAt: { lte: now },
        OR: [{ endedAt: null }, { endedAt: { gt: now } }],
        organizationMembership: {
          organizationId: context.tenantId,
          status: "ACTIVE",
          startedAt: { lte: now },
          OR: [{ endedAt: null }, { endedAt: { gt: now } }],
        },
      },
      select: {
        organizationMembership: {
          select: { identityId: true },
        },
      },
      orderBy: { createdAt: "asc" },
    });
    const uniqueIdentities = [...new Set(memberships.map(({ organizationMembership }) => organizationMembership.identityId))];
    return {
      data: uniqueIdentities.map((identityId) => ({
        identityId,
        label: `Member ${identityId.slice(0, 8)}`,
      })),
    };
  });
}
