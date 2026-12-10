/**
 * Pure access-policy evaluation.
 *
 * Context must be assembled on the server from verified identity and trusted
 * membership/role records. Browser-supplied roles and permissions are never trusted.
 */
export interface AccessContext {
  subjectId: string | null;
  tenantId: string | null;
  propertyIds: readonly string[];
  permissions: readonly string[];
  propertyPermissions?: Readonly<Record<string, readonly string[]>>;
}

export interface AccessRequest {
  permission: string;
  tenantId: string;
  propertyId?: string;
}

export type AccessDenialReason =
  | "unauthenticated"
  | "tenant_context_missing"
  | "tenant_scope_mismatch"
  | "property_scope_mismatch"
  | "permission_missing";

export type AccessDecision =
  | { allowed: true }
  | { allowed: false; reason: AccessDenialReason };

export function authorize(
  context: AccessContext,
  request: AccessRequest,
): AccessDecision {
  if (!context.subjectId) return { allowed: false, reason: "unauthenticated" };
  if (!context.tenantId) return { allowed: false, reason: "tenant_context_missing" };
  if (context.tenantId !== request.tenantId) {
    return { allowed: false, reason: "tenant_scope_mismatch" };
  }

  if (request.propertyId) {
    if (!context.propertyIds.includes(request.propertyId)) {
      return { allowed: false, reason: "property_scope_mismatch" };
    }
    const globalGrant = context.permissions.includes(request.permission);
    const propertyGrant = context.propertyPermissions?.[request.propertyId]
      ?.includes(request.permission) ?? false;
    if (!globalGrant && !propertyGrant) {
      return { allowed: false, reason: "permission_missing" };
    }
    return { allowed: true };
  }

  if (!context.permissions.includes(request.permission)) {
    return { allowed: false, reason: "permission_missing" };
  }
  return { allowed: true };
}
