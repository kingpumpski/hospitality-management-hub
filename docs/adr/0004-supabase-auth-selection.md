# ADR-0004: Select Supabase Auth for application identity

- Status: Selected for implementation; deployment integration pending environment verification.
- Date: 2026-12-11
- Owners: Identity, Platform Security
- Scope: Human sign-in, session validation, MFA factor lifecycle and external identity mapping for GHOP.

## Context

GHOP is a Next.js App Router application with a PostgreSQL/Prisma operational data model. Its server-side identity contract already maps a verified identity by the stable pair `issuer + subject` and deliberately does not authorize by email. The current adapter denies all requests until a provider is configured.

The repository currently has no Supabase Auth client dependencies or Supabase Auth server integration. The authoritative operational database target and migration baseline also remain unconfirmed. This decision therefore selects an identity service, not a database target, and does not authorize connecting to or modifying any existing database.

## Decision

Select **Supabase Auth** as GHOP's default managed identity service, subject to confirming the project owner-controlled Supabase Auth project and its environment configuration.

Reasons:

1. A free entry tier is available for development and early validation, with a published allowance of 50,000 monthly active users and basic MFA. Limits, inactivity pausing and operational features must be rechecked before launch.
2. Supabase Auth provides TOTP authenticator-app MFA without a per-factor charge and supports server-side Next.js sessions.
3. It is a managed identity service, reducing the amount of password storage, credential recovery, token issuance and session lifecycle code GHOP must own.
4. The returned identity can map cleanly to GHOP's existing `ExternalIdentity(issuer, subject)` model without treating email as a stable identifier.
5. It can remain an identity boundary separate from GHOP's operational data model. The operational database is not assumed to be hosted by Supabase.

Auth.js is not selected as the identity provider: it is an application authentication library, not a hosted identity service. It would leave GHOP responsible for more of the identity lifecycle and MFA integration. Clerk and Auth0 remain possible future adapters, but are not the default selection.

## Integration contract

1. Use the supported Supabase SSR integration for Next.js cookie-based sessions. Pin package versions and commit the matching lockfile.
2. Use server-side `auth.getUser()` (or the currently documented server-side verified-claims API where appropriate) to validate the user with the Auth service. Never authorize from `getSession()` alone, decoded client JWT payloads, browser headers, user-editable metadata, or client-supplied tenant IDs.
3. Derive the stable subject only from the verified Auth user ID. Derive/validate issuer from the configured Supabase Auth project URL. Reject missing, malformed or unexpected issuer configuration.
4. Resolve GHOP's `ExternalIdentity` by the exact `issuer + subject` pair, then resolve active organization/property memberships from GHOP's database. Supabase organization metadata, email, phone, user metadata and app metadata do not grant GHOP roles or tenant access.
5. Keep authorization, role assignments, property memberships and tenant ownership in GHOP's database. A valid Supabase session is authentication only, never authorization.
6. Use PKCE and secure, HttpOnly, SameSite cookies; require HTTPS in deployed environments; protect state-changing routes against CSRF; rate-limit sign-in, recovery and sensitive actions; use short, risk-appropriate session lifetimes and revoke sessions on account suspension.
7. Implement TOTP MFA enrollment, challenge and verification. Require MFA/AAL2 for platform administrators and privileged financial, identity, access-control and security operations. Define recovery codes and account recovery procedures before production enablement.
8. Never expose a Supabase secret/service-role key to the browser or prefix it with `NEXT_PUBLIC_`. Only publishable client keys may be public. Keep all secrets in the deployment secret manager and rotate them.
9. Configure allowed redirect URLs, email delivery/SMTP, abuse controls, audit/log retention and monitoring before production. Do not rely on the free tier for production backup, uptime or inactivity guarantees.
10. Preserve provider neutrality in the domain layer: the adapter returns only verified issuer and subject, and provider-specific objects do not enter business services.

## Free-tier and production qualification

The free tier is suitable for development and controlled early testing, not a blanket production-readiness guarantee. The current published plan has a 50,000 MAU allowance but also has project inactivity pausing and does not include automatic database backups. Before production, the owner must review current plan terms, expected traffic, uptime, backups, audit retention, email delivery, data residency and support requirements, and select an operational plan accordingly. Auth service availability must not be coupled to a free tier's inactivity behavior for a live global hospitality platform.

TOTP MFA is documented as free to use. SMS delivery and other paid or region-dependent capabilities must not be assumed free.

## Required configuration (secrets must never be committed)

- `SUPABASE_URL`: project URL for the approved Auth project.
- `SUPABASE_PUBLISHABLE_KEY`: public publishable key, safe for client configuration when required.
- `SUPABASE_AUTH_ISSUER`: expected JWT issuer for strict issuer matching; derive only from approved project configuration.
- Server-side secret key only if a future, separately reviewed server operation requires it; never place it in browser code or logs.

No real project values belong in source control. Environment validation must fail closed when configuration is absent or inconsistent.

## Rollout sequence

1. Confirm the owner-approved Supabase Auth project, region/data residency, project URL, keys and authorized redirect domains. Do not infer the project from another application.
2. Pin compatible `@supabase/supabase-js` and `@supabase/ssr` versions, commit the lockfile and review the package release notes.
3. Implement cookie-aware server/client factories and middleware/proxy refresh according to current Next.js and Supabase documentation.
4. Replace the deny-by-default identity adapter with verified server-side identity resolution. Keep all protected routes deny-by-default until verified.
5. Add sign-in, sign-out, invite/activation, email verification, password recovery, session revocation and TOTP MFA screens/flows.
6. Link verified issuer/subject to GHOP ExternalIdentity using an explicit, audited invitation/provisioning flow. Do not auto-provision privileged memberships based on email domains.
7. Add unit, route, browser and PostgreSQL integration tests for invalid/expired/revoked tokens, issuer mismatch, missing identity, multiple tenants, suspended membership, MFA assurance and CSRF.
8. Configure production secrets and operational monitoring only after the owner confirms the target environment. Test recovery and incident procedures.
9. Enable production sign-in only after a successful security review and deployment verification.

## Consequences and limitations

- GHOP uses a managed identity service while retaining its own tenant membership and authorization authority.
- No provider implementation is active until the project environment is confirmed and configuration is supplied through the secret manager.
- Existing protected routes remain deny-by-default; no unauthenticated fallback is permitted.
- Supabase Auth does not implement GHOP RBAC, organization membership, payment authorization, or tenant isolation on its own.
- The choice may be revisited if the product requires contractual SSO, regional hosting, compliance terms or support guarantees unavailable on the selected plan.

## Acceptance evidence

- Verified server-side session validation and stable issuer/subject mapping.
- TOTP enrollment/challenge/verification and privileged-action MFA enforcement.
- Cookie, CSRF, rate-limit, revocation and issuer-mismatch tests.
- GHOP tenant membership and permission checks remain authoritative.
- No service-role/secret key in client bundles, source control or logs.
- CI, security review and deployment smoke tests pass in the owner-approved environment.


## Current integration status

The owner will connect the GHOP Supabase database at a later stage. Until the dedicated GHOP project and its approved environment configuration are available, Supabase Auth integration remains deferred. Do not reuse the separately connected harmony-health-hub project. Database-independent engineering can continue without weakening the deny-by-default identity boundary.
