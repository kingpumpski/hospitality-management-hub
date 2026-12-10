import "server-only";

/** Stable provider claims; email is deliberately not used as the identity key. */
export interface VerifiedIdentity {
  issuer: string;
  subject: string;
}

/**
 * Provider adapter contract.
 *
 * Replace this deny-by-default implementation only when the deployment's
 * authentication provider is selected and its server-side session validation
 * is configured. Never parse identity claims from arbitrary request headers.
 */
export async function getVerifiedIdentity(): Promise<VerifiedIdentity | null> {
  return null;
}
