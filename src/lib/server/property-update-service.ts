import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma, type PropertyType } from "@prisma/client";
import { prisma } from "@/lib/server/prisma";
import { withAuditedTransaction } from "@/lib/server/audited-transaction";
import {
  assertTenantAccess,
  type TrustedTenantContext,
} from "@/lib/server/tenant-context";

export interface UpdatePropertyInput {
  name?: string;
  type?: PropertyType;
  address?: string | null;
  timezone?: string;
}

export class PropertyUpdateConflictError extends Error {
  constructor() {
    super("Property update idempotency key was already used for a different request");
    this.name = "PropertyUpdateConflictError";
  }
}

function validateUpdate(input: UpdatePropertyInput): UpdatePropertyInput {
  const keys = Object.keys(input);
  if (keys.length === 0) throw new PropertyInputError("body");

  const patch: UpdatePropertyInput = {};
  if (input.name !== undefined) {
    if (typeof input.name !== "string" || !input.name.trim() || input.name.trim().length > 120) {
      throw new PropertyInputError("name");
    }
    patch.name = input.name.trim();
  }
  if (input.type !== undefined) {
    if (!["HOTEL", "RESTAURANT", "MIXED"].includes(input.type)) {
      throw new PropertyInputError("type");
    }
    patch.type = input.type;
  }
  if (input.address !== undefined) {
    if (input.address !== null && (typeof input.address !== "string" || input.address.length > 500)) {
      throw new PropertyInputError("address");
    }
    patch.address = typeof input.address === "string" ? input.address.trim() || null : null;
  }
  if (input.timezone !== undefined) {
    if (typeof input.timezone !== "string" || !input.timezone.trim()) {
      throw new PropertyInputError("timezone");
    }
    try {
      new Intl.DateTimeFormat("en", { timeZone: input.timezone }).format();
    } catch {
      throw new PropertyInputError("timezone");
    }
    patch.timezone = input.timezone;
  }
  return patch;
}

export class PropertyInputError extends Error {
  constructor(readonly field: string) {
    super("Invalid property input");
    this.name = "PropertyInputError";
  }
}

/**
 * Updates only non-destructive property configuration. Ownership, membership,
 * identity and operational history are never changed by this operation.
 */
export async function updateOrganizationProperty(
  context: TrustedTenantContext,
  propertyId: string,
  input: UpdatePropertyInput,
  idempotencyKey: string,
) {
  const patch = validateUpdate(input);
  if (idempotencyKey.length < 8 || idempotencyKey.length > 128) {
    throw new PropertyInputError("idempotencyKey");
  }

  assertTenantAccess(context, { permission: "property.update", propertyId });

  const current = await prisma.property.findFirst({
    where: { id: propertyId, organizationId: context.tenantId },
    select: { id: true },
  });
  if (!current) return null;

  const dedupeKey = `property.update:${context.tenantId}:${propertyId}:${idempotencyKey}`;
  const payload = {
    propertyId,
    changes: patch,
  } satisfies Prisma.InputJsonObject;
  const priorEvent = await prisma.outboxEvent.findUnique({
    where: { dedupeKey },
    select: { organizationId: true, payload: true },
  });
  if (priorEvent) {
    if (priorEvent.organizationId !== context.tenantId ||
        JSON.stringify(priorEvent.payload) !== JSON.stringify(payload)) {
      throw new PropertyUpdateConflictError();
    }
    return prisma.property.findFirst({
      where: { id: propertyId, organizationId: context.tenantId },
      select: { id: true, name: true, type: true, address: true, timezone: true },
    });
  }

  const eventId = randomUUID();
  try {
    return await withAuditedTransaction(context, {
      permission: "property.update",
      propertyId,
      action: "property.updated",
      entityType: "Property",
      entityId: propertyId,
      metadata: { changedFields: Object.keys(patch) } satisfies Prisma.InputJsonObject,
      eventType: "property.updated",
      aggregateType: "Property",
      aggregateId: propertyId,
      dedupeKey,
      payload,
    }, async (transaction) => {
      const result = await transaction.property.updateMany({
        where: { id: propertyId, organizationId: context.tenantId },
        data: patch,
      });
      if (result.count !== 1) return null;
      return transaction.property.findFirst({
        where: { id: propertyId, organizationId: context.tenantId },
        select: { id: true, name: true, type: true, address: true, timezone: true },
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const event = await prisma.outboxEvent.findUnique({
        where: { dedupeKey },
        select: { organizationId: true, payload: true },
      });
      if (event?.organizationId === context.tenantId &&
          JSON.stringify(event.payload) === JSON.stringify(payload)) {
        return prisma.property.findFirst({
          where: { id: propertyId, organizationId: context.tenantId },
          select: { id: true, name: true, type: true, address: true, timezone: true },
        });
      }
      throw new PropertyUpdateConflictError();
    }
    throw error;
  }
}
