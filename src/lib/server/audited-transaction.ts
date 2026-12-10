import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/server/prisma";
import { setDatabaseTenantContext } from "@/lib/server/tenant-database";
import {
  assertTenantAccess,
  type TrustedTenantContext,
} from "@/lib/server/tenant-context";

type TransactionClient = Prisma.TransactionClient;

export interface AuditedEventInput {
  permission: string;
  propertyId?: string;
  action: string;
  entityType: string;
  entityId: string;
  requestId?: string;
  metadata?: Prisma.InputJsonValue;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  dedupeKey: string;
  payload: Prisma.InputJsonValue;
}

/**
 * Execute a domain mutation, immutable audit record and outbox enqueue as one
 * database transaction. A failure in any step rolls back the entire operation.
 * Consumers must still process outbox messages idempotently.
 */
export async function withAuditedTransaction<T>(
  context: TrustedTenantContext,
  input: AuditedEventInput,
  work: (transaction: TransactionClient) => Promise<T>,
): Promise<T> {
  assertTenantAccess(context, {
    permission: input.permission,
    ...(input.propertyId ? { propertyId: input.propertyId } : {}),
  });

  return prisma.$transaction(async (transaction) => {
    await setDatabaseTenantContext(transaction, context.tenantId, context.subjectId);
    const result = await work(transaction);

    await transaction.auditEvent.create({
      data: {
        organizationId: context.tenantId,
        actorIdentityId: context.subjectId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        ...(input.requestId ? { requestId: input.requestId } : {}),
        ...(input.metadata ? { metadata: input.metadata } : {}),
      },
    });

    await transaction.outboxEvent.create({
      data: {
        organizationId: context.tenantId,
        eventType: input.eventType,
        aggregateType: input.aggregateType,
        aggregateId: input.aggregateId,
        dedupeKey: input.dedupeKey,
        payload: input.payload,
      },
    });

    return result;
  });
}
