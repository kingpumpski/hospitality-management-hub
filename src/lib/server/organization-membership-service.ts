import "server-only";
import { withTenantDatabaseContext } from "@/lib/server/tenant-database";
import { assertTenantAccess, type TrustedTenantContext } from "@/lib/server/tenant-context";

export class InvalidMembershipCursorError extends Error {
  constructor() {
    super("Invalid membership cursor");
    this.name = "InvalidMembershipCursorError";
  }
}

export interface OrganizationMemberPageOptions {
  limit: number;
  cursor?: string;
}

/** Lists membership records only within the verified organization. */
export async function listOrganizationMembers(
  context: TrustedTenantContext,
  options: OrganizationMemberPageOptions,
) {
  assertTenantAccess(context, { permission: "organization.membership.view" });

  const limit = Math.min(100, Math.max(1, Math.trunc(options.limit) || 25));
  return withTenantDatabaseContext(context.tenantId, async (transaction) => {
  if (options.cursor) {
    const cursorExists = await transaction.organizationMembership.findFirst({
      where: { id: options.cursor, organizationId: context.tenantId },
      select: { id: true },
    });
    if (!cursorExists) throw new InvalidMembershipCursorError();
  }

  const rows = await transaction.organizationMembership.findMany({
    where: { organizationId: context.tenantId },
    ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
    take: limit + 1,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      status: true,
      startedAt: true,
      endedAt: true,
      createdAt: true,
      identity: { select: { id: true, email: true, displayName: true } },
      roleAssignments: {
        where: { role: { scope: "ORGANIZATION" } },
        select: { role: { select: { key: true, name: true } } },
      },
      propertyMemberships: {
        select: {
          id: true,
          propertyId: true,
          status: true,
          startedAt: true,
          endedAt: true,
          property: { select: { name: true } },
          roleAssignments: {
            where: { role: { scope: "PROPERTY" } },
            select: { role: { select: { key: true, name: true } } },
          },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  const hasMore = rows.length > limit;
  const data = rows.slice(0, limit).map((membership) => ({
    id: membership.id,
    status: membership.status,
    startedAt: membership.startedAt,
    endedAt: membership.endedAt,
    createdAt: membership.createdAt,
    identity: membership.identity,
    roles: membership.roleAssignments.map(({ role }) => role),
    properties: membership.propertyMemberships.map((propertyMembership) => ({
      id: propertyMembership.id,
      propertyId: propertyMembership.propertyId,
      propertyName: propertyMembership.property.name,
      status: propertyMembership.status,
      startedAt: propertyMembership.startedAt,
      endedAt: propertyMembership.endedAt,
      roles: propertyMembership.roleAssignments.map(({ role }) => role),
    })),
  }));

  return {
    data,
    page: {
      limit,
      hasMore,
      nextCursor: hasMore ? rows[limit - 1]?.id ?? null : null,
    },
  };
  }, context.subjectId);
}}
