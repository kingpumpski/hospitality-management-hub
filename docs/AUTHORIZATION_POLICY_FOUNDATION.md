# Authorization policy foundation

## Implemented policy evaluator
`src/security/access-control.ts` provides a pure deny-by-default evaluator for:
- Verified subject presence.
- Required tenant context.
- Exact tenant match.
- Property membership scope.
- Explicit permission grants.

The evaluator returns structured denial reasons so server actions and API handlers can translate denials into consistent responses and audit events.

## Critical trust boundary
The evaluator is not an authentication system, membership store, session parser, or database row-level security policy. Its `AccessContext` must be constructed exclusively on the server from a verified identity and trusted membership/permission records. Never accept the context, tenant ID, property IDs or permission list from browser input, URL parameters, local storage or client-side state.

## Implemented authorization foundations
- The Supabase SSR identity adapter and server tenant-context resolver validate identity claims, active organization membership, active property memberships and persisted role grants. The identity provider remains unconfigured until deployment credentials and provider settings are supplied; protected requests deny by default.
- Tenant and property scope are resolved from database membership and role-assignment records. Client-provided role names and permission arrays are never trusted.
- `src/security/permission-catalog.json` is the single source for 200+ granular permission definitions and scoped role templates. The catalogue includes organization, property and platform boundaries.
- `src/security/permission-catalog.ts` validates catalogue coverage and prevents template instantiation unless the actor already holds every permission in the template.
- `GET /api/v1/roles/templates` exposes tenant-safe templates and permission definitions only to members with `organization.roles.view`.
- `prisma/seed.cjs` seeds permission definitions only; it does not assign role grants or create memberships.
- Existing role creation checks actor-held permissions, registered permission codes, tenant context, idempotency and audited outbox writes.

## Remaining controls and release gates
1. Implement property-scoped and organization-scoped role-template instantiation and role assignment with active-membership checks, role-scope validation, delegation authority and maker-checker approval.
2. Apply the full permission evaluator to every route, server action, service, background worker, export, cache and realtime subscription.
3. Provision the dedicated non-superuser application role and verify PostgreSQL RLS against the authoritative database baseline.
4. Complete provider configuration, hosted redirect/recovery, MFA/session revocation and live authentication tests.
5. Implement audited, time-limited platform support access with explicit approval; never create a broad platform-admin bypass.
6. Add end-to-end cross-tenant and property-scope negative tests before operational records are released.

## Current status
The authorization foundation is materially implemented and CI-tested, but not production-enforced. The identity adapter is intentionally unconfigured in this repository state, role templates are definitions rather than assigned database roles, and production migration/RLS release remains blocked pending authoritative database baseline verification.
