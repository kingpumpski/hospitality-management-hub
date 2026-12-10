import "server-only";
import { authorize, type AccessContext, type AccessRequest } from "@/security/access-control";
import { getVerifiedIdentity } from "@/lib/server/identity-provider";
import {
  withIdentityDatabaseContext,
  withTenantDatabaseContext,
} from "@/lib/server/tenant-database";

export interface TrustedTenantContext extends AccessContext {
  tenantId: string;
  subjectId: string;
}

export class AccessDeniedError extends Error {
  constructor(readonly reason: string) {
    super("Access denied");
    this.name = "AccessDeniedError";
  }
}

export function assertTenantAccess(
  context: TrustedTenantContext,
  request: Omit<AccessRequest, "tenantId">,
): void {
  const decision = authorize(context, { ...request, tenantId: context.tenantId });
  if (!decision.allowed) throw new AccessDeniedError(decision.reason);
}

type PermissionGrant = {
  role: { permissions: Array<{ permission: { code: string } }> };
};

function permissionCodes(assignments: PermissionGrant[]): string[] {
  return [...new Set(assignments.flatMap((assignment) =>
    assignment.role.permissions.map(({ permission }) => permission.code),
  ))];
}

/**
 * The optional tenant ID is only a membership selector, never proof of access.
 * Verified issuer/subject claims establish identity context first. The selected
 * organization context is then set inside a separate transaction before any
 * tenant-scoped membership, role or property data is loaded.
 */
export async function requireTrustedTenantContext(
  requestedTenantId?: string,
): Promise<TrustedTenantContext> {
  const verified = await getVerifiedIdentity();
  if (!verified) throw new AccessDeniedError("unauthenticated");

  const identityResolution = await withIdentityDatabaseContext(verified, async (transaction) => {
    const identity = await transaction.externalIdentity.findUnique({
      where: { issuer_subject: { issuer: verified.issuer, subject: verified.subject } },
      select: { id: true },
    });
    if (!identity) return null;

    const now = new Date();
    const memberships = await transaction.organizationMembership.findMany({
      where: {
        identityId: identity.id,
        status: "ACTIVE",
        startedAt: { lte: now },
        OR: [{ endedAt: null }, { endedAt: { gt: now } }],
        organization: { status: "ACTIVE" },
        ...(requestedTenantId ? { organizationId: requestedTenantId } : {}),
      },
      select: { id: true, organizationId: true },
    });
    return { identity, memberships };
  });

  if (!identityResolution) throw new AccessDeniedError("identity_not_provisioned");
  const { identity, memberships } = identityResolution;

  if (memberships.length === 0) throw new AccessDeniedError("active_membership_not_found");
  if (!requestedTenantId && memberships.length > 1) {
    throw new AccessDeniedError("tenant_selection_required");
  }

  const membership = memberships[0];
  const now = new Date();
  const fullMembership = await withTenantDatabaseContext(
    membership.organizationId,
    (transaction) => transaction.organizationMembership.findFirst({
      where: {
        id: membership.id,
        organizationId: membership.organizationId,
        status: "ACTIVE",
        startedAt: { lte: now },
        OR: [{ endedAt: null }, { endedAt: { gt: now } }],
      },
      include: {
        roleAssignments: {
          where: { role: { scope: "ORGANIZATION" } },
          include: { role: { include: { permissions: { include: { permission: true } } } } },
        },
        propertyMemberships: {
          where: {
            status: "ACTIVE",
            startedAt: { lte: now },
            OR: [{ endedAt: null }, { endedAt: { gt: now } }],
            property: { organizationId: membership.organizationId },
          },
          include: {
            roleAssignments: {
              where: { role: { scope: "PROPERTY" } },
              include: { role: { include: { permissions: { include: { permission: true } } } } },
            },
          },
        },
      },
    }),
    identity.id,
  );
  if (!fullMembership) throw new AccessDeniedError("active_membership_not_found");

  const propertyPermissions: Record<string, string[]> = {};
  for (const propertyMembership of fullMembership.propertyMemberships) {
    propertyPermissions[propertyMembership.propertyId] =
      permissionCodes(propertyMembership.roleAssignments);
  }

  return {
    subjectId: identity.id,
    tenantId: fullMembership.organizationId,
    propertyIds: fullMembership.propertyMemberships.map(({ propertyId }) => propertyId),
    permissions: permissionCodes(fullMembership.roleAssignments),
    propertyPermissions,
  };
}
