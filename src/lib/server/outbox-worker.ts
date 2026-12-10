import "server-only";

import type { Prisma } from "@prisma/client";
import { getOutboxPrisma } from "./outbox-prisma";

const MAX_ATTEMPTS = 8;
const DEFAULT_LEASE_SECONDS = 90;
const MAX_BATCH_SIZE = 100;

export interface ClaimedOutboxEvent {
  id: string;
  organizationId: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  payload: Prisma.JsonValue;
  attempts: number;
  dedupeKey: string;
}

export type OutboxHandler = (event: ClaimedOutboxEvent) => Promise<void>;
export type OutboxHandlers = Readonly<Record<string, OutboxHandler>>;

export interface OutboxBatchResult {
  claimed: number;
  delivered: number;
  retried: number;
  deadLettered: number;
}

/**
 * Claims events using PostgreSQL row locks and SKIP LOCKED. Expired PROCESSING
 * leases can be reclaimed after a crashed worker. The worker must have a
 * unique instance ID and handlers must be idempotent.
 */
async function claimBatch(
  workerId: string,
  batchSize: number,
  leaseSeconds: number,
): Promise<ClaimedOutboxEvent[]> {
  const workerPrisma = getOutboxPrisma();
  return workerPrisma.$transaction((transaction) =>
    transaction.$queryRaw<ClaimedOutboxEvent[]>`
      WITH candidates AS (
        SELECT "id"
        FROM "OutboxEvent"
        WHERE (
          ("status" = 'PENDING'::"OutboxStatus" AND "availableAt" <= NOW())
          OR
          ("status" = 'PROCESSING'::"OutboxStatus"
            AND "lockedAt" <= NOW() - (${leaseSeconds} * INTERVAL '1 second'))
        )
        AND "attempts" < ${MAX_ATTEMPTS}
        ORDER BY "availableAt" ASC, "createdAt" ASC
        FOR UPDATE SKIP LOCKED
        LIMIT ${batchSize}
      )
      UPDATE "OutboxEvent" AS event
      SET
        "status" = 'PROCESSING'::"OutboxStatus",
        "lockedAt" = NOW(),
        "lockedBy" = ${workerId},
        "attempts" = event."attempts" + 1,
        "lastErrorCode" = NULL
      FROM candidates
      WHERE event."id" = candidates."id"
      RETURNING
        event."id",
        event."organizationId",
        event."eventType",
        event."aggregateType",
        event."aggregateId",
        event."payload",
        event."attempts",
        event."dedupeKey"
    `,
  );
}

async function markDelivered(eventId: string, workerId: string): Promise<boolean> {
  const result = await getOutboxPrisma().outboxEvent.updateMany({
    where: { id: eventId, status: "PROCESSING", lockedBy: workerId },
    data: {
      status: "DELIVERED",
      processedAt: new Date(),
      lockedAt: null,
      lockedBy: null,
      lastErrorCode: null,
    },
  });
  return result.count === 1;
}

async function markFailed(
  event: ClaimedOutboxEvent,
  workerId: string,
  errorCode: string,
): Promise<"retried" | "deadLettered" | "lease_lost"> {
  const terminal = event.attempts >= MAX_ATTEMPTS;
  const backoffSeconds = Math.min(3600, 15 * 2 ** Math.max(0, event.attempts - 1));
  const safeCode = /^[A-Z0-9_]{1,64}$/.test(errorCode) ? errorCode : "DELIVERY_FAILED";

  const result = await prisma.outboxEvent.updateMany({
    where: { id: event.id, status: "PROCESSING", lockedBy: workerId },
    data: {
      status: terminal ? "FAILED" : "PENDING",
      availableAt: new Date(Date.now() + backoffSeconds * 1000),
      lockedAt: null,
      lockedBy: null,
      lastErrorCode: safeCode,
    },
  });

  if (result.count !== 1) return "lease_lost";
  return terminal ? "deadLettered" : "retried";
}

/**
 * Processes one bounded batch. This function does not start a scheduler or
 * expose a public endpoint; invoke it from a trusted background runtime.
 */
export async function processOutboxBatch(
  workerId: string,
  handlers: OutboxHandlers,
  options: { batchSize?: number; leaseSeconds?: number } = {},
): Promise<OutboxBatchResult> {
  if (!workerId.trim() || workerId.length > 128) {
    throw new Error("A unique outbox worker ID is required.");
  }

  const batchSize = Math.max(1, Math.min(MAX_BATCH_SIZE, options.batchSize ?? 25));
  const leaseSeconds = Math.max(30, Math.min(600, options.leaseSeconds ?? DEFAULT_LEASE_SECONDS));
  const events = await claimBatch(workerId, batchSize, leaseSeconds);

  const result: OutboxBatchResult = {
    claimed: events.length,
    delivered: 0,
    retried: 0,
    deadLettered: 0,
  };

  for (const event of events) {
    try {
      const handler = handlers[event.eventType];
      if (!handler) {
        await markFailed(event, workerId, "HANDLER_NOT_REGISTERED").then((outcome) => {
          if (outcome === "retried") result.retried += 1;
          if (outcome === "deadLettered") result.deadLettered += 1;
        });
        continue;
      }

      await handler(event);
      if (await markDelivered(event.id, workerId)) result.delivered += 1;
    } catch {
      const outcome = await markFailed(event, workerId, "DELIVERY_FAILED");
      if (outcome === "retried") result.retried += 1;
      if (outcome === "deadLettered") result.deadLettered += 1;
    }
  }

  return result;
}
