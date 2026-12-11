# ADR-0003: Tenant-owned guest profiles

- Status: Accepted as a design constraint; implementation and migration are pending.
- Date: 2026-12-11
- Owners: CRM, Data, Security
- Scope: Guest identity and guest-linked hospitality transactions across organizations, brands, properties and outlets.

## Context

The current legacy `Guest` record is globally addressable and uses a globally unique email address. Reservations and table bookings can reference that record, but the record has no organization ownership key. A global guest lookup or uniqueness rule can therefore reveal or join guest information across otherwise isolated hospitality tenants. Enabling guest-linked writes or relying on tenant row-level security without resolving this ownership model would undermine tenant isolation.

The current PMS availability and housekeeping read paths intentionally avoid returning guest details. This ADR preserves that boundary until the data model and migration have been reviewed.

## Decision

1. Guest operational profiles are owned by an organization. A guest profile must carry a non-null organization ownership key before it can be used by tenant-scoped workflows.
2. Guest identity matching is tenant-local by default. Email and phone are contact attributes, not globally unique cross-tenant identifiers. No automatic cross-organization matching, merge, or disclosure is permitted.
3. Reservation, table-booking, CRM, loyalty, and guest-service references must prove that the referenced guest profile belongs to the same organization as the owning property/outlet and transaction.
4. Where a person interacts with multiple organizations, each organization has a separate profile and independent consent, preferences, loyalty state, retention and access controls. A future explicit portability or federation capability would require a separate security/privacy design and affirmative authorization; it is not implied by shared contact details.
5. Guest-facing account identity, if introduced, must be separated from organization-owned operational profiles. Authentication subject identifiers must not be used as a global guest-data join key.
6. Guest data returned to users or integrations must be minimized and projected according to purpose, tenant, property scope, role and consent. Audit sensitive access and all privileged changes.
7. Deletion, anonymization, retention holds, export and correction must be designed with jurisdiction-specific policy adapters. Do not silently delete financial or legally required transaction records; detach or pseudonymize guest references according to an approved retention policy.
8. No reservation or table-booking write path may be enabled against the current global Guest model.

## Target data constraints

The implementation proposal must include, at minimum:

- A tenant-owned guest profile with a required `organizationId` foreign key.
- A composite candidate key such as `(organizationId, id)` for tenant-safe references.
- Reservation and table-booking foreign keys that enforce guest/property organization consistency, preferably through composite foreign keys or equivalent database-enforced constraints.
- Tenant-scoped indexes for normalized contact lookup; no global unique email or phone constraint.
- Explicitly documented normalization rules, with no assumption that an email or phone uniquely identifies a human.
- Separate consent, communication preference and retention state with auditable effective dates.
- RLS policies that deny access when tenant context is absent and enforce organization ownership on reads and writes.
- A documented policy for guests whose organization relationship is unknown during legacy migration.

These are design requirements, not an approved Prisma schema or executable migration.

## Migration and rollout requirements

Before implementation or production migration:

1. Confirm the authoritative database, environment ownership, migration history and recoverable backup/restore process.
2. Inventory every legacy Guest, Reservation and TableBooking row, all referencing tables, unique constraints, indexes, triggers and external integrations.
3. Determine property-to-organization ownership and identify orphaned, ambiguous or conflicting records. Do not infer ownership from email, phone or names.
4. Produce a deterministic, reviewable backfill mapping. Quarantine unresolved records; do not assign them to an arbitrary tenant.
5. Add the tenant-owned profile and integrity constraints additively; validate row counts and referential integrity before switching reads/writes.
6. Run migration rehearsal and rollback/restore exercises against a disposable copy representative of production.
7. Test cross-tenant read/write denial, missing-context denial, same-contact values in separate tenants, concurrent reservation writes, retention operations and audit coverage.
8. Cut over behind a feature flag only after data-owner approval and successful verification. Retain a documented rollback path until reconciliation is complete.

No production data migration, destructive schema change, RLS activation or legacy-table deletion is authorized by this ADR.

## Consequences

- Tenant-safe guest-linked workflows remain blocked until the target model and migration are implemented and verified.
- Existing read-only PMS availability and housekeeping views can continue because they do not expose guest PII.
- The design avoids cross-tenant contact matching and preserves independent organization control of guest records.
- Additional schema, migration, privacy, retention and integration work is required before reservations, table bookings, CRM or loyalty can be considered operational.

## Required acceptance evidence

- Prisma schema and migration reviewed against the confirmed database baseline.
- PostgreSQL integration tests for tenant ownership and composite relationship integrity.
- RLS tests for missing tenant context and cross-tenant denial.
- Legacy data reconciliation report and migration rehearsal evidence.
- Guest data access projection, consent and retention tests.
- End-to-end tests for reservation and table-booking creation, modification and cancellation using tenant-owned profiles.

Until all evidence exists, this decision is an architecture guardrail only and must not be reported as an implemented workflow.


## Current implementation gate

Guest-profile schema changes and reservation/table-booking writes remain deferred until the owner connects the dedicated GHOP database and confirms the authoritative migration baseline. This does not block database-independent workspace, policy, validation, documentation or test improvements. The existing global Guest model must not be used for new tenant-owned writes.
