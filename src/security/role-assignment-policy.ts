export type AssignmentMembershipStatus = "INVITED" | "ACTIVE" | "SUSPENDED" | "REVOKED";
export type AssignableRoleScope = "PLATFORM" | "ORGANIZATION" | "PROPERTY";

export type RoleAssignmentCandidate =
  | {
      roleScope: AssignableRoleScope;
      roleOrganizationId: string | null;
      target: {
        kind: "organization";
        membershipOrganizationId: string;
        membershipStatus: AssignmentMembershipStatus;
      };
    }
  | {
      roleScope: AssignableRoleScope;
      roleOrganizationId: string | null;
      target: {
        kind: "property";
        membershipOrganizationId: string;
        membershipStatus: AssignmentMembershipStatus;
        propertyMembershipStatus: AssignmentMembershipStatus;
        propertyOrganizationId: string | null;
      };
    };

export type RoleAssignmentDecision =
  | { allowed: true }
  | {
      allowed: false;
      reason:
        | "platform_role_requires_platform_principal"
        | "role_scope_target_mismatch"
        | "membership_not_active"
        | "role_organization_missing"
        | "role_organization_mismatch"
        | "property_organization_mismatch";
    };

/**
 * Pure preflight policy for tenant role assignment.
 * Database constraints remain mandatory; this function is not a substitute
 * for PostgreSQL enforcement or a production assignment endpoint.
 */
export function evaluateRoleAssignment(
  candidate: RoleAssignmentCandidate,
): RoleAssignmentDecision {
  const { roleScope, roleOrganizationId, target } = candidate;

  if (roleScope === "PLATFORM") {
    return { allowed: false, reason: "platform_role_requires_platform_principal" };
  }

  if (
    (roleScope === "ORGANIZATION" && target.kind !== "organization") ||
    (roleScope === "PROPERTY" && target.kind !== "property")
  ) {
    return { allowed: false, reason: "role_scope_target_mismatch" };
  }

  if (target.membershipStatus !== "ACTIVE") {
    return { allowed: false, reason: "membership_not_active" };
  }

  if (!roleOrganizationId) {
    return { allowed: false, reason: "role_organization_missing" };
  }

  if (target.membershipOrganizationId !== roleOrganizationId) {
    return { allowed: false, reason: "role_organization_mismatch" };
  }

  if (target.kind === "property") {
    if (target.propertyMembershipStatus !== "ACTIVE") {
      return { allowed: false, reason: "membership_not_active" };
    }
    if (target.propertyOrganizationId !== target.membershipOrganizationId) {
      return { allowed: false, reason: "property_organization_mismatch" };
    }
  }

  return { allowed: true };
}
