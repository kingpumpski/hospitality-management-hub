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

## Open prerequisites
1. Confirm the production/development database target and migration history.
2. Select the authentication provider for the deployment.
3. Confirm how existing properties map to legal/business organizations.
4. Identify the first verified platform administrator and property administrators.
