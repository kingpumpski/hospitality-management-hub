# Tenant foundation and legacy-data migration plan

## Objective

Introduce organization ownership and tenant-safe identity without breaking existing property and hospitality records. The Prisma schema now contains additive identity and governance models. No migration has been generated or applied, and no production database has been changed.

## Phase 0 — inventory and baseline
- Confirm the authoritative database and current migration history.
- Back up the database and verify restoration.
- Inventory existing properties, guests, rooms, reservations, table bookings, staff and foreign-key relationships.
- Identify orphan records, duplicate emails and inconsistent property references.
- Confirm the identity provider and its stable issuer/subject claims.
- Record row counts and checksums for pre/post migration comparison.

**Gate:** no migration until the actual target database and current schema state are verified.

## Phase 1 — additive ownership and identity schema (schema drafted)
The Prisma schema now defines:
- Organization with status, locale and timezone.
- ExternalIdentity keyed by unique issuer/subject pair; email is not an identity key.
- OrganizationMembership and PropertyMembership with status and effective dates.
- Role, Permission, RolePermission and scoped RoleAssignment.
- Nullable Property.organizationId and organization relation.
- AuditEvent and OutboxEvent, including a unique outbox deduplication key.

Property.organizationId is intentionally nullable. The schema is not a migration and must not be treated as deployed. Role-assignment scope constraints and RLS policies still require database-level enforcement in the migration.

## Phase 2 — controlled legacy backfill
- Create or confirm one organization owner for each existing property using verified business ownership data.
- Backfill Property.organizationId.
- Verify every Property maps to exactly one Organization.
- Add memberships only from verified administrator/user records.
- Do not invent memberships from staff display names or email addresses.
- Keep a deterministic mapping report and reconciliation counts.

**Gate:** zero unowned properties, zero cross-organization references, and reviewed exception report.

## Phase 3 — tenant-aware operational relations
- Add tenant scope to operational tables where direct scope materially improves safe querying and RLS.
- Enforce composite foreign keys or equivalent constraints so child records cannot reference a parent in another organization.
- Replace global uniqueness rules with tenant-scoped uniqueness where the business meaning requires it.
- Preserve globally unique technical IDs where appropriate.
- Review guest deduplication separately; guest identity may span properties only under explicit privacy and consent rules.

## Phase 4 — RLS and service integration
- Configure a verified identity-provider adapter and active membership provisioning.
- Set trusted tenant context inside each database transaction from verified server identity and membership.
- Enable RLS with deny-by-default policies.
- Test direct SQL access under each application role.
- Ensure service-role credentials are never exposed to browser clients.
- Add audit events and transactional outbox writes for security-sensitive operations.
- Test that missing tenant context returns no tenant rows.

## Phase 5 — enforce and release
- Make ownership columns non-null only after reconciliation.
- Add production migration verification and rollback procedures.
- Run tenant-isolation tests across at least two organizations and multiple properties.
- Verify backup/restore, audit retention and incident response.
- Release module transactions only after service-level authorization and RLS tests pass.

## Migration safety rules
- Additive migrations first; no destructive column/table drops in the tenant foundation.
- Never silently assign unknown records to an arbitrary tenant.
- Never infer tenant ownership from browser input.
- Never enable RLS without a tested trusted-context mechanism.
- Never run migrations against production from this repository workflow.
- Capture row counts, referential integrity checks and reconciliation evidence at each gate.

## Disposable PostgreSQL RLS verification

A candidate policy set is stored in `prisma/diagnostics/proposed-tenant-rls.sql`. CI applies it only to the disposable PostgreSQL 16 database after `prisma db push`, then tests that:
- tenant-scoped reads return no rows when no tenant context is set;
- organization A sees only its own properties and rooms;
- organization B sees only its own properties;
- cross-tenant property writes are rejected by RLS;
- the legacy globally keyed Guest table remains inaccessible to the tenant application role until guest identity is redesigned.

The candidate uses transaction-local `app.current_identity_issuer` / `app.current_identity_subject` settings for identity-first membership resolution and `app.current_organization_id` for tenant-owned service operations, under a non-superuser `ghop_app` role. The application now has shared transaction-context helpers and tenant context is applied to the current property, membership, role, room-availability and housekeeping service paths, as well as audited mutations. This remains partial coverage: the outbox worker, system jobs, any future direct Prisma query and the full deployment role setup still require review. These policies are not enabled in application databases. Production activation requires a complete service/query-path audit, identity-provider verification, dedicated role/privilege provisioning, guest model migration and tests under the actual deployment role.

## Open prerequisites
1. Confirm the production/development database target and migration history.
2. Select the authentication provider for the deployment.
3. Confirm how existing properties map to legal/business organizations.
4. Identify the first verified platform administrator and property administrators.

## Database invariants to enforce after the baseline is verified

The following are migration requirements, not constraints currently active in a database.

### Role assignment target cardinality

Require exactly one assignment target:

```sql
ALTER TABLE "RoleAssignment"
ADD CONSTRAINT "RoleAssignment_exactly_one_scope_target"
CHECK (
  ("organizationMembershipId" IS NOT NULL AND "propertyMembershipId" IS NULL)
  OR
  ("organizationMembershipId" IS NULL AND "propertyMembershipId" IS NOT NULL)
);
```

### Cross-table scope consistency

A normal PostgreSQL CHECK constraint cannot validate `Role.scope` or membership ownership in other tables. Implement a constraint trigger (or a carefully designed denormalized composite foreign-key model) that rejects:
- an ORGANIZATION role assigned to a property membership;
- a PROPERTY role assigned to an organization membership;
- a property membership whose property belongs to a different organization than its organization membership;
- a tenant-owned role assigned to a membership from another organization;
- a PLATFORM role assigned through either tenant membership target until a distinct platform-principal model exists.

### Global and tenant role keys

Review uniqueness before adding indexes. PostgreSQL unique indexes treat NULL values as distinct by default, so the existing nullable `Role.organizationId` plus `@@unique([organizationId, key])` does not prevent duplicate global role keys. After checking existing rows, add separate partial unique indexes for global roles and organization-owned roles.

### Application preflight policy (implemented; not database enforcement)

The application now has a pure role-assignment policy that rejects:
- platform roles assigned through tenant membership targets;
- organization/property role-to-target scope mismatches;
- invited, suspended or revoked memberships;
- tenant-owned roles assigned to a membership from another organization;
- property memberships whose property belongs to a different organization.

Unit tests cover valid and invalid combinations and run in CI. This is an early rejection layer only. It does not replace the database CHECK/constraint-trigger/composite-FK requirements above, and it does not authorize enabling a role-assignment API before PostgreSQL constraints and integration tests are in place.

### Disposable PostgreSQL CI verification

A non-production SQL guardrail candidate is stored at `prisma/diagnostics/proposed-role-assignment-constraints.sql`. CI creates an isolated PostgreSQL 16 service, pushes the current Prisma schema into that disposable database, applies the candidate constraints/triggers, and runs `tests/integration/role-assignment-constraints.test.cjs`.

The integration suite covers valid organization/property assignments and rejects:
- cross-organization role assignment;
- role/target scope mismatches;
- platform roles assigned through tenant memberships;
- property memberships that point across organizations;
- assignments without exactly one target;
- membership suspension/revocation that would invalidate existing assignments;
- property ownership changes and role scope changes that would invalidate assignments.

This is test-only evidence for the proposed invariants. The SQL file is not a production migration and is not applied to any user database. Before release, reconcile existing rows, review the exact production baseline, adapt the SQL into a versioned migration and verify rollback/restore behavior.

### Required verification

Migration tests must prove each invalid assignment is rejected and valid organization/property assignments succeed. Run them against PostgreSQL, not only SQLite or mocked Prisma. Keep these changes in the same reviewed migration sequence as the verified tenant ownership backfill; do not apply them to an unknown database baseline.


## Additional workflow-runtime schema candidates (2026-12-14)

The current feature branch adds versioned `WorkflowDefinition`, `WorkflowInstance`, `WorkflowTask`, `ModuleEventInbox` and recipient-scoped `Notification` models. The disposable CI RLS candidate covers tenant/property isolation, a worker-only event inbox, and a notification worker restricted to active organization recipients. These are not production migrations and must not be applied until the authoritative database baseline, migration history, data state, restore evidence and rollback plan are verified. See `docs/WORKFLOW_RUNTIME_PERSISTENCE.md`.
