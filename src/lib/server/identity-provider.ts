import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { toSupabaseProviderIdentity } from "@/security/supabase-identity";

/** Stable provider claims; email is deliberately not used as the identity key. */
export interface VerifiedIdentity {
  issuer: string;
  subject: string;
}

/**
 * Verify the cookie-backed Supabase access token and return only its stable
 * issuer/subject pair. Missing configuration, invalid tokens and issuer
 * mismatches all fail closed.
 */
export async function getVerifiedIdentity(): Promise<VerifiedIdentity | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) return null;

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) return null;

  const normalizedSupabaseUrl = supabaseUrl.endsWith("/") ? supabaseUrl.slice(0, -1) : supabaseUrl;
  const expectedIssuer = `${normalizedSupabaseUrl}/auth/v1`;
  return toSupabaseProviderIdentity(data.claims, expectedIssuer);
}
