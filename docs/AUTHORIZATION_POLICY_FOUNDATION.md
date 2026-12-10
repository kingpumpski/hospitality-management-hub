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

## Required next controls
1. Integrate a verified authentication provider and resolve the subject ID from its server-validated session/token.
2. Resolve organization membership, active tenant and property assignments from trusted database records.
3. Load permission grants from role/permission assignments; do not trust role names supplied by the client.
4. Call this evaluator at every server action, route handler and service boundary.
5. Add PostgreSQL row-level security as a second enforcement layer; do not rely on UI checks.
6. Add audited, time-limited, separately authorized support access rather than a broad platform-admin bypass.
7. Test tenant isolation and property scoping against a real PostgreSQL test database before enabling operational records.

## Current status
The evaluator is implemented and unit-tested in isolation. It is not yet connected to an authentication provider, Prisma request context, database membership tables, server actions, API routes or RLS. Therefore it does not yet protect production data.
