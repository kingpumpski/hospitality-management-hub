import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/server/prisma";

export type TenantDatabaseTransaction = Prisma.TransactionClient;

export interface VerifiedDatabaseIdentity {
  issuer: string;
  subject: string;
}

/** Set transaction-local tenant context from a server-verified tenant decision. */
export async function setDatabaseTenantContext(
  transaction: TenantDatabaseTransaction,
  tenantId: string,
  identityId?: string,
): Promise<void> {
  if (!tenantId || tenantId.length > 256) throw new Error("Invalid tenant database context");
  await transaction.$queryRaw`SELECT set_config('app.current_organization_id', ${tenantId}, true)`;
  if (identityId) {
    if (identityId.length > 256) throw new Error("Invalid verified identity ID");
    await transaction.$queryRaw`SELECT set_config('app.current_identity_id', ${identityId}, true)`;
  }
}

/** Set transaction-local identity claims before resolving organization memberships. */
export async function setDatabaseIdentityContext(
  transaction: TenantDatabaseTransaction,
  identity: VerifiedDatabaseIdentity,
): Promise<void> {
  if (!identity.issuer || !identity.subject ||
      identity.issuer.length > 2048 || identity.subject.length > 512) {
    throw new Error("Invalid verified identity database context");
  }
  await transaction.$queryRaw`SELECT
    set_config('app.current_identity_issuer', ${identity.issuer}, true),
    set_config('app.current_identity_subject', ${identity.subject}, true)`;
}

export async function withTenantDatabaseContext<T>(
  tenantId: string,
  work: (transaction: TenantDatabaseTransaction) => Promise<T>,
  identityId?: string,
): Promise<T> {
  return prisma.$transaction(async (transaction) => {
    await setDatabaseTenantContext(transaction, tenantId, identityId);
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
