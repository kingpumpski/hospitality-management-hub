/**
 * Pure access-policy evaluation.
 *
 * Security boundary: callers MUST construct AccessContext on the server from a
 * verified identity and trusted tenant/property membership records. Never
 * build it from browser-provided tenant IDs, roles, or permission arrays.
 */
export interface AccessContext {
  subjectId: string | null;
  tenantId: string | null;
  propertyIds: readonly string[];
  permissions: readonly string[];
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
  if (request.propertyId && !context.propertyIds.includes(request.propertyId)) {
    return { allowed: false, reason: "property_scope_mismatch" };
  }
  if (!context.permissions.includes(request.permission)) {
    return { allowed: false, reason: "permission_missing" };
  }
  return { allowed: true };
}
