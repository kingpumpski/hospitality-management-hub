import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/server/prisma";

export type TenantDatabaseTransaction = Prisma.TransactionClient;

export interface VerifiedDatabaseIdentity {
  issuer: string;
  subject: string;
}

/**
 * Establish a tenant context and, when supplied, the trusted actor identity.
 * Always clear identity-bootstrap claims so policies cannot combine modes.
 */
export async function setDatabaseTenantContext(
  transaction: TenantDatabaseTransaction,
  tenantId: string,
  identityId?: string,
): Promise<void> {
  if (!tenantId || tenantId.length > 256) throw new Error("Invalid tenant database context");
  if (identityId !== undefined && (!identityId || identityId.length > 256)) {
    throw new Error("Invalid tenant actor database context");
  }
  await transaction.$queryRaw`SELECT
    set_config('app.current_organization_id', ${tenantId}, true),
    set_config('app.current_identity_issuer', '', true),
    set_config('app.current_identity_subject', '', true),
    set_config('app.current_identity_id', ${identityId ?? ""}, true)`;
}

/**
 * Establish identity-only context before membership resolution. Clearing the
 * organization setting is essential: identity bootstrap RLS policies must not
 * inherit a tenant selected by any earlier transaction on a pooled connection.
 */
export async function setDatabaseIdentityContext(
  transaction: TenantDatabaseTransaction,
  identity: VerifiedDatabaseIdentity,
): Promise<void> {
  if (!identity.issuer || !identity.subject ||
      identity.issuer.length > 2048 || identity.subject.length > 512) {
    throw new Error("Invalid verified identity database context");
  }
  await transaction.$queryRaw`SELECT
    set_config('app.current_organization_id', '', true),
    set_config('app.current_identity_issuer', ${identity.issuer}, true),
    set_config('app.current_identity_subject', ${identity.subject}, true),
    set_config('app.current_identity_id', '', true)`;
}

export async function withTenantDatabaseContext<T>(
  tenantId: string,
  work: (transaction: TenantDatabaseTransaction) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (transaction) => {
    await setDatabaseTenantContext(transaction, tenantId);
    return work(transaction);
  });
}

export async function withIdentityDatabaseContext<T>(
  identity: VerifiedDatabaseIdentity,
  work: (transaction: TenantDatabaseTransaction) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (transaction) => {
    await setDatabaseIdentityContext(transaction, identity);
    return work(transaction);
  });
}
