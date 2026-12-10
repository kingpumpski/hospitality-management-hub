# Data Access and Page-to-Database Contract

## Standard request path

1. A page or client component calls a versioned route under `/api/v1`, or a server component calls an exported server service.
2. The route validates input and delegates to the owning service. Routes do not contain Prisma queries.
3. The service requires a trusted tenant context created by the authentication adapter. Browser-provided tenant IDs, property IDs, roles and permission arrays are never trusted.
4. The access policy checks identity, tenant, property scope and permission.
5. The repository/service applies the authorized scope to every database query.
6. Mutations (when introduced) validate domain state and write the business record, audit event and outbox event in one database transaction.
7. Responses use stable JSON contracts and never expose provider credentials or raw database errors.

## Current endpoints

| Method | Route | Purpose | Current state |
|---|---|---|---|
| GET | `/api/v1/system/health` | Application/database readiness | Implemented; no secrets returned |
| GET | `/api/v1/workspaces/:module` | Workspace manifest and dependencies | Implemented; registry-backed metadata only |

## Server-side services

- `src/lib/server/prisma.ts`: one shared Prisma client per runtime process.
- `src/lib/server/tenant-context.ts`: trusted context contract and deny-by-default gate.
- `src/lib/server/property-service.ts`: property reads scoped to the authorized property IDs.

## Important activation boundary

No identity provider or membership persistence is configured yet. Consequently, `requireTrustedTenantContext` denies access rather than inventing a user or trusting a browser header. The property service is ready for the future verified identity adapter, but cannot be invoked by public routes as an authenticated user today.

## Database migration policy

The existing schema contains live-looking legacy hospitality entities but no verified migration history or confirmed production database. Do not run `prisma migrate dev`, `db push`, destructive SQL, or tenant backfills against an unknown database. The next schema tranche must first establish the migration baseline and backup/restore procedure, then introduce additive organization and membership tables, verify legacy property ownership, and only then enforce tenant constraints and row-level security.

## Error and response conventions

- `400`: malformed input or invalid domain transition.
- `401`: no verified identity.
- `403`: identity exists but lacks tenant/property permission.
- `404`: resource absent within the caller's authorized scope.
- `409`: uniqueness or concurrency conflict.
- `422`: valid shape but failed business validation.
- `503`: required dependency unavailable.
- Never return SQL text, stack traces, secrets or unrestricted Prisma errors.
