import "server-only";
import { randomUUID } from "node:crypto";
import { withTenantDatabaseContext } from "@/lib/server/tenant-database";
import { Prisma, type PropertyType } from "@prisma/client";
import { withAuditedTransaction } from "@/lib/server/audited-transaction";
import { assertTenantAccess, type TrustedTenantContext } from "@/lib/server/tenant-context";

export interface CreatePropertyInput {
  name: string;
  type: PropertyType;
  address?: string;
  timezone: string;
}

export class PropertyInputError extends Error {
  constructor(readonly field: string) {
    super("Invalid property input");
    this.name = "PropertyInputError";
  }
}

export async function createOrganizationProperty(
  context: TrustedTenantContext,
  input: CreatePropertyInput,
  idempotencyKey: string,
) {
  if (!input.name.trim() || input.name.trim().length > 120) {
    throw new PropertyInputError("name");
  }
  if (!["HOTEL", "RESTAURANT", "MIXED"].includes(input.type)) {
    throw new PropertyInputError("type");
  }
  if (input.address !== undefined && input.address.length > 500) {
    throw new PropertyInputError("address");
  }
  try {
    new Intl.DateTimeFormat("en", { timeZone: input.timezone }).format();
  } catch {
    throw new PropertyInputError("timezone");
  }
  if (idempotencyKey.length < 8 || idempotencyKey.length > 128) {
    throw new PropertyInputError("idempotencyKey");
  }

  assertTenantAccess(context, { permission: "property.create" });

  const dedupeKey = `property.create:${context.tenantId}:${idempotencyKey}`;
  const priorEvent = await withTenantDatabaseContext(context.tenantId, (transaction) =>
    transaction.outboxEvent.findUnique({
      where: { dedupeKey },
      select: { aggregateId: true, organizationId: true },
    }),
  );
  if (priorEvent?.organizationId === context.tenantId) {
    const priorProperty = await withTenantDatabaseContext(context.tenantId, (transaction) =>
      transaction.property.findFirst({
        where: { id: priorEvent.aggregateId, organizationId: context.tenantId },
        select: { id: true, name: true, type: true, address: true, timezone: true },
      }),
    );
    if (priorProperty) return priorProperty;
  }

  const id = randomUUID();
  try {
    return await withAuditedTransaction(context, {
    permission: "property.create",
    action: "property.created",
    entityType: "Property",
    entityId: id,
    metadata: { type: input.type } satisfies Prisma.InputJsonObject,
    eventType: "property.created",
    aggregateType: "Property",
    aggregateId: id,
    dedupeKey,
    payload: {
      propertyId: id,
      name: input.name.trim(),
      type: input.type,
    } satisfies Prisma.InputJsonObject,
  }, async (transaction) => transaction.property.create({
    data: {
      id,
      organizationId: context.tenantId,
      name: input.name.trim(),
      type: input.type,
      address: input.address?.trim() || null,
      timezone: input.timezone,
    },
    select: { id: true, name: true, type: true, address: true, timezone: true },
  }));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const event = await withTenantDatabaseContext(context.tenantId, (transaction) =>
        transaction.outboxEvent.findUnique({
          where: { dedupeKey },
          select: { aggregateId: true, organizationId: true },
        }),
      );
      if (event?.organizationId === context.tenantId) {
        const existing = await withTenantDatabaseContext(context.tenantId, (transaction) =>
          transaction.property.findFirst({
            where: { id: event.aggregateId, organizationId: context.tenantId },
            select: { id: true, name: true, type: true, address: true, timezone: true },
          }),
        );
        if (existing) return existing;
      }
    }
    throw error;
  }
}
