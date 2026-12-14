import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { withTenantDatabaseContext } from "@/lib/server/tenant-database";
import { withAuditedTransaction } from "@/lib/server/audited-transaction";
import { canDelegatePermissions, isValidOrganizationRoleKey } from "@/security/role-policy";
import { assertTenantAccess, type TrustedTenantContext } from "@/lib/server/tenant-context";

const MAX_ROLE_PERMISSION_GRANTS = 250;

export class RoleInputError extends Error {
  constructor(readonly field: string) {
    super("Invalid role input");
    this.name = "RoleInputError";
  }
}

export class RolePermissionEscalationError extends Error {
  constructor() {
    super("A role cannot grant permissions the actor does not hold");
    this.name = "RolePermissionEscalationError";
  }
}

export class UnknownRolePermissionError extends Error {
  constructor() {
    super("One or more permissions are not registered");
    this.name = "UnknownRolePermissionError";
  }
}

export async function listOrganizationRoles(context: TrustedTenantContext) {
  assertTenantAccess(context, { permission: "organization.roles.view" });
  return withTenantDatabaseContext(context.tenantId, (transaction) => transaction.role.findMany({
    where: { organizationId: context.tenantId, scope: "ORGANIZATION" },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: {
      id: true,
      key: true,
      name: true,
      isSystem: true,
      createdAt: true,
      permissions: {
        select: { permission: { select: { code: true, description: true } } },
        orderBy: { permission: { code: "asc" } },
      },
    },
  }));
}

export async function createOrganizationRole(
  context: TrustedTenantContext,
  input: { key: string; name: string; permissionCodes: string[] },
  idempotencyKey: string,
) {
  assertTenantAccess(context, { permission: "organization.roles.manage" });

  const key = input.key.trim().toLowerCase();
  const name = input.name.trim();
  if (!isValidOrganizationRoleKey(key)) throw new RoleInputError("key");
  if (!name || name.length > 80) throw new RoleInputError("name");
  if (!Array.isArray(input.permissionCodes) || input.permissionCodes.length < 1 ||
      input.permissionCodes.length > MAX_ROLE_PERMISSION_GRANTS) {
    throw new RoleInputError("permissionCodes");
  }
  const permissionCodes = [...new Set(input.permissionCodes)];
  if (permissionCodes.length !== input.permissionCodes.length ||
      permissionCodes.some((code) => typeof code !== "string" || code.length > 120)) {
    throw new RoleInputError("permissionCodes");
  }
  if (idempotencyKey.length < 8 || idempotencyKey.length > 128) {
    throw new RoleInputError("idempotencyKey");
  }
  if (!canDelegatePermissions(context.permissions, permissionCodes)) {
    throw new RolePermissionEscalationError();
  }

  const dedupeKey = `role.create:${context.tenantId}:${idempotencyKey}`;
  const previous = await withTenantDatabaseContext(context.tenantId, (transaction) =>
    transaction.outboxEvent.findUnique({
      where: { dedupeKey },
      select: { aggregateId: true, organizationId: true },
    }),
  );
  if (previous?.organizationId === context.tenantId) {
    const existing = await withTenantDatabaseContext(context.tenantId, (transaction) => transaction.role.findFirst({
      where: { id: previous.aggregateId, organizationId: context.tenantId, scope: "ORGANIZATION" },
      select: {
        id: true, key: true, name: true, isSystem: true, createdAt: true,
        permissions: { select: { permission: { select: { code: true, description: true } } } },
      },
    }));
    if (existing) return existing;
  }

  const id = randomUUID();
  try {
    return await withAuditedTransaction(context, {
      permission: "organization.roles.manage",
      action: "organization.role.created",
      entityType: "Role",
      entityId: id,
      metadata: { key, permissionCodes } satisfies Prisma.InputJsonObject,
      eventType: "organization.role.created",
      aggregateType: "Role",
      aggregateId: id,
      dedupeKey,
      payload: { roleId: id, key, permissionCodes } satisfies Prisma.InputJsonObject,
    }, async (transaction) => {
      const permissions = await transaction.permission.findMany({
        where: { code: { in: permissionCodes } },
        select: { id: true, code: true },
      });
      if (permissions.length !== permissionCodes.length) throw new UnknownRolePermissionError();
      return transaction.role.create({
        data: {
          id,
          organizationId: context.tenantId,
          key,
          name,
          scope: "ORGANIZATION",
          isSystem: false,
          permissions: {
            create: permissions.map(({ id: permissionId }) => ({ permission: { connect: { id: permissionId } } })),
          },
        },
        select: {
          id: true, key: true, name: true, isSystem: true, createdAt: true,
          permissions: { select: { permission: { select: { code: true, description: true } } } },
        },
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const event = await withTenantDatabaseContext(context.tenantId, (transaction) =>
        transaction.outboxEvent.findUnique({
          where: { dedupeKey },
          select: { aggregateId: true, organizationId: true },
        }),
      );
      if (event?.organizationId === context.tenantId) {
        const existing = await withTenantDatabaseContext(context.tenantId, (transaction) => transaction.role.findFirst({
          where: { id: event.aggregateId, organizationId: context.tenantId, scope: "ORGANIZATION" },
          select: {
            id: true, key: true, name: true, isSystem: true, createdAt: true,
            permissions: { select: { permission: { select: { code: true, description: true } } } },
          },
        }));
        if (existing) return existing;
      }
    }
    throw error;
  }
}
