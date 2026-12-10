import "server-only";
import { authorize, type AccessContext, type AccessRequest } from "@/security/access-control";

/**
 * A trusted context must be created by the configured authentication adapter
 * after loading active membership and role grants from the database.
 * Never construct this object from request body, query parameters or headers.
 */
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
  const decision = authorize(context, {
    ...request,
    tenantId: context.tenantId,
  });
  if (!decision.allowed) throw new AccessDeniedError(decision.reason);
}

/**
 * Until an identity provider is configured, request context is intentionally
 * unavailable. This prevents public requests from acquiring tenant privileges.
 */
export async function requireTrustedTenantContext(): Promise<TrustedTenantContext> {
  throw new AccessDeniedError("identity_provider_not_configured");
}
