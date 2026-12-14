# Data Access and Page-to-Database Contract

## Standard request path

1. A page or client component calls a versioned route under `/api/v1`, or a server component calls an exported server service.
2. The route validates input and delegates to the owning service. Routes do not contain business Prisma queries.
3. The identity adapter returns a provider-verified issuer/subject pair. Email is not an identity key.
4. The tenant-context resolver finds an active external identity, organization membership and active property memberships in the database.
5. The authorization policy checks tenant, property and permission grants. Organization grants and property-scoped grants are evaluated separately.
6. Tenant-owned service reads execute inside `withTenantDatabaseContext`, which sets transaction-local `app.current_organization_id` from the server-resolved context. Identity resolution first uses `withIdentityDatabaseContext` with provider-verified issuer/subject claims.
7. Domain mutations use `withAuditedTransaction`, which sets the same tenant context and commits the business change, audit record and outbox event atomically.
8. Services retain explicit organization/property filters in addition to transaction context; RLS is a second database boundary, not a replacement for service authorization.
9. API responses use stable JSON contracts and never expose provider credentials, SQL text or raw database errors.

## Current endpoints

| Method | Route | Purpose | Current state |
|---|---|---|---|
| GET | `/api/v1/system/health` | Application/database readiness | Implemented; no secrets returned |
| GET | `/api/v1/workspaces` | Registered workspace catalogue | Implemented; registry-backed metadata |
| GET | `/api/v1/workspaces/:module` | Workspace manifest, operational workflows and event dependencies | Implemented; registry-backed metadata with workflow lifecycle, permission and event subscription contracts |
| GET | `/api/v1/identity/context` | Verified tenant and permission context | Implemented; denies until identity adapter is configured |
| GET | `/api/v1/properties` | Accessible property list | Implemented; tenant selector is revalidated against membership |
| POST | `/api/v1/properties` | Create organization-owned property | Implemented; requires `property.create`, idempotency key and atomic audit/outbox writes |
| GET | `/api/v1/properties/:propertyId` | Authorized property detail | Implemented; tenant and property permissions enforced |
| PATCH | `/api/v1/properties/:propertyId` | Update non-destructive property configuration | Implemented; requires `property.update`, idempotency key and atomic audit/outbox writes |
| GET | `/api/v1/properties/:propertyId/rooms/availability` | Room availability for a stay window | Implemented; requires `pms.rooms.view`, tenant-scoped and read-only |
| GET | `/api/v1/properties/:propertyId/housekeeping/rooms` | Housekeeping room status board | Implemented; requires `housekeeping.rooms.view`, tenant-scoped and read-only |
| GET | `/api/v1/memberships` | Paginated organization membership directory | Implemented; requires `organization.membership.view` and tenant-scoped query |
| GET | `/api/v1/roles` | Organization role catalogue | Implemented; requires `organization.roles.view` |
| POST | `/api/v1/roles` | Create organization-scoped custom role | Implemented; requires `organization.roles.manage`, idempotency key and permission-delegation checks |
| GET | `/api/v1/roles/templates` | List scoped role templates and permission definitions | Implemented; requires `organization.roles.view`; platform templates are withheld |
| POST | `/api/v1/roles/templates` | Instantiate an organization-scoped role template | Implemented; requires `organization.roles.manage`, actor possession of every template permission, idempotency key and atomic audit/outbox writes; property-scoped template assignment remains separate |

## Server-side services

- `src/lib/server/prisma.ts`: shared server-only Prisma client.
- `src/lib/server/tenant-database.ts`: transaction-local verified identity and organization context helpers.
- `src/lib/server/identity-provider.ts`: provider-neutral verified identity adapter contract; current implementation intentionally returns no identity.
- `src/lib/server/tenant-context.ts`: resolves active database membership and organization/property role grants.
- `src/lib/server/property-service.ts`: organization-filtered property reads with per-property permission checks.
- `src/lib/server/property-write-service.ts`: validated property creation with tenant ownership, permission checks, idempotent replay and atomic audit/outbox records.
- `src/lib/server/organization-membership-service.ts`: paginated organization membership reads with explicit organization-level permission and nested property-role projection.
- `src/lib/server/organization-role-service.ts`: organization role listing and audited custom-role creation; only permissions already held by the acting identity may be delegated.
- `src/lib/server/audited-transaction.ts`: atomic business write, audit record and outbox enqueue.

The membership directory is read-only in this tranche. It returns membership status, internal identity IDs, organization roles and property assignments; contact fields are withheld until tenant-safe identity projection is enforced by the production RLS design. It does not invite, activate, suspend or revoke members. Role endpoints list organization-scoped roles and create custom organization roles; property/platform role assignment and role editing/deletion remain unimplemented. Tenant selection is a selector only: the server always verifies active membership before returning a context. The context endpoint returns only the signed-in internal identity ID, active tenant/property scope and permission codes.
- `src/lib/server/audited-transaction.ts`: atomic domain write + audit event + idempotency-keyed outbox enqueue.

## Tenant transaction context propagation

The server now resolves provider-verified identity claims inside a transaction-local identity context before enumerating active organization memberships. After an organization is selected and membership is revalidated, the trusted organization ID is set transaction-locally before loading role grants and property memberships.

Tenant-owned property, membership, role, room-availability and housekeeping reads use the tenant transaction helper. Audited property and role mutations set the same tenant context inside the mutation/audit/outbox transaction. Explicit organization and property filters remain in place.

This is groundwork for RLS, not production activation. Remaining work includes auditing every database access path (including outbox worker and system jobs), provisioning a dedicated non-superuser application role, handling the legacy global Guest model, and validating the full flow against the authoritative migrated database. The identity adapter is still unconfigured, so protected user requests remain denied until a provider is selected and configured.

## Identity and authorization boundary

The identity adapter is deliberately unconfigured and returns `null`. Therefore protected routes return an authentication denial rather than manufacturing a user or trusting browser headers. Once a provider is selected, its server-side session validation must return stable issuer/subject claims; the corresponding ExternalIdentity and memberships must be provisioned before access is granted.

A tenant identifier may be used as a selector when a user belongs to multiple organizations, but the resolver always rechecks active membership in the database. Property-scoped permissions do not become organization-wide permissions.

## Permission catalogue and seeding

`prisma/seed.cjs` idempotently ensures the implemented platform permission codes (`property.view`, `property.create`, `organization.membership.view`, `organization.roles.view`, `organization.roles.manage`). Run `npm run db:seed` only after the verified database schema is migrated. Seeding creates permission definitions; it does not grant them to any role. Role grants must be explicitly provisioned through a separately authorized administration process.

## Database migration policy

The Prisma schema now contains additive organization, external identity, membership, role, permission, audit and outbox models. Property.organizationId remains nullable so legacy property rows are not assigned an invented owner. No migration has been generated or applied. First verify the authoritative database, existing migration history, backups and legacy ownership mapping. The read-only diagnostic at `prisma/diagnostics/tenant-foundation-preflight.sql` supports this review without changing the database. Only then create and test the additive migration and RLS policies.

## Audit and event delivery

The business mutation, audit event and outbox enqueue must share one database transaction. The outbox `dedupeKey` is unique; consumers must still be idempotent because delivery is at-least-once, not exactly-once. Do not place secrets, payment credentials or unnecessary guest personal data in event payloads. Audit records must not be editable through ordinary business APIs.

## Outbox processing foundation

`src/lib/server/outbox-worker.ts` provides a bounded server-only worker primitive:
- Claims batches with PostgreSQL `FOR UPDATE SKIP LOCKED`.
- Uses a worker lease so abandoned PROCESSING events can be reclaimed.
- Increments attempts and retries with capped exponential backoff.
- Marks successful delivery only when the same worker still owns the lease.
- Moves events to FAILED after the configured attempt limit.
- Uses a generic failure code rather than persisting exception text that may contain sensitive data.

This is a worker primitive, not an activated delivery system. No scheduler, deployment worker, event-specific delivery handlers, or operational alerting has been configured. Delivery remains at-least-once: every registered handler must use the event dedupe key or another stable idempotency key at its destination. A handler that performs an external side effect and crashes before acknowledgement may be invoked again.

The new lease and error fields exist in Prisma schema only. They require a reviewed additive migration against the verified database baseline before the worker can run.

## Error and response conventions

- `400`: malformed input or invalid domain transition.
- `401`: no verified identity or identity not provisioned.
- `403`: identity exists but lacks active tenant/property permission.
- `404`: resource absent within the caller's authorized scope.
- `409`: uniqueness or concurrency conflict.
- `422`: valid shape but failed business validation.
- `503`: required dependency unavailable.
- Never return SQL text, stack traces, secrets or unrestricted Prisma errors.
