# Supabase Auth configuration

## Selected provider

GHOP uses Supabase Auth as its managed identity provider. Application authorization remains in GHOP's organization/property membership and role model; a valid Supabase session alone never grants access to a tenant.

## Required runtime configuration

Set these environment variables in the server deployment and local development environment:

- `NEXT_PUBLIC_SUPABASE_URL`: the exact Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: that project's publishable key.

Do not put a Supabase secret or legacy `service_role` key in a `NEXT_PUBLIC_*` variable. Do not commit project credentials. The database URL and the outbox worker database URL are separate secrets and are not Supabase Auth keys.

If either Auth variable is missing, the identity adapter returns no identity and protected services deny access.

## Request verification

- The Next.js root `proxy.ts` uses `@supabase/ssr` to refresh cookie-backed sessions with `auth.getClaims()`.
- Server-side identity resolution independently calls `auth.getClaims()`; it does not trust `getSession()`, browser headers, user metadata or email as identity evidence.
- The verified `iss` claim must exactly match `<NEXT_PUBLIC_SUPABASE_URL>/auth/v1`; the stable subject is the verified `sub` claim.
- The subject is mapped to GHOP's `ExternalIdentity` using issuer + subject. Email is not an identity key.
- A verified Supabase identity without an active GHOP organization membership is still denied.

## Dashboard configuration still required

Before enabling sign-in in a deployed environment, the project owner must configure and verify:

1. Allowed application site URL and redirect URLs for each environment.
2. Email confirmation and password recovery redirect flows.
3. MFA policy (TOTP enrollment and challenge requirements) for privileged roles.
4. Session lifetime and refresh behavior appropriate to the deployment.
5. SMTP delivery and sender-domain verification for production email.
6. Account recovery, support and incident-revocation procedures.

The repository changes do not configure a Supabase project, create users, grant memberships, assign roles, or enable MFA policy in a hosted project.

## Security verification

CI tests issuer/subject mapping as a pure function. A live deployment test must additionally verify a valid project token, wrong-project issuer rejection, expired/revoked sessions, cookie refresh, MFA challenge behavior and denial for users without active GHOP membership.

References:
- [Supabase Next.js SSR guide](https://supabase.com/docs/guides/auth/server-side/nextjs)
- [Supabase SSR guide](https://supabase.com/docs/guides/auth/server-side)
