export interface ProviderIdentity {
  issuer: string;
  subject: string;
}

export interface SupabaseIdentityClaims {
  iss?: unknown;
  sub?: unknown;
}

/**
 * Convert cryptographically verified Supabase JWT claims into the
 * provider-neutral identity key. Email and user-editable metadata are
 * intentionally excluded.
 */
export function toSupabaseProviderIdentity(
  claims: SupabaseIdentityClaims | null | undefined,
  expectedIssuer: string,
): ProviderIdentity | null {
  if (!claims || typeof claims !== "object") return null;

  const issuer = claims.iss;
  const subject = claims.sub;

  if (
    typeof issuer !== "string" ||
    issuer !== expectedIssuer ||
    typeof subject !== "string" ||
    subject.trim().length === 0
  ) {
    return null;
  }

  return { issuer, subject };
}
