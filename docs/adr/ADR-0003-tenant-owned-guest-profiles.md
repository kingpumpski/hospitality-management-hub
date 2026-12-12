# ADR-0003: Tenant-owned guest profiles and privacy boundaries

- Status: Accepted for implementation design; database implementation blocked pending baseline verification
- Date: 2026-12-12
- Owners: CRM, Data and Security
- Related register item: GHOP-041
- Related design: `docs/TENANT_FOUNDATION_MIGRATION_PLAN.md`

## Context

The current Prisma schema contains a globally shared `Guest` model. Its email field is globally unique, and both `Reservation` and `TableBooking` reference it directly. The guest row has no organization owner. This model cannot safely support a multi-tenant hospitality platform: one tenant's guest records could be exposed or inferred by another tenant, global email uniqueness can reveal cross-tenant relationships, and tenant RLS cannot safely scope the guest row through its own ownership key.

The current `Property` model has a nullable `organizationId`. Existing guest, reservation and table-booking data may therefore require ownership reconciliation before any schema conversion. The repository's database target and migration baseline have not yet been verified.

## Decision

1. **A guest profile belongs to exactly one organization.** The target model is an organization-owned `GuestProfile`; it is not a globally shared person directory.
2. **No cross-tenant guest matching.** Do not search, deduplicate, merge, or disclose profiles across organizations, even when email address or phone number matches.
3. **No globally unique email or phone.** Contact values are attributes, not identity keys. Multiple guests may share an address or phone (for example, family or group contacts); uniqueness must not be inferred from contact data.
4. **Property access is inherited only through a verified tenant relationship.** A user must have active organization membership and any required property membership/permission. A property ID supplied by a client is never authorization evidence.
5. **Reservations and table bookings must reference a guest profile owned by the same organization as the booking's property.** Enforce this in the database with composite keys/foreign keys or an equivalently strong constraint, not only in application code.
6. **Guest portal identity is separate from the guest profile.** If guest self-service is added, link a verified external identity to a profile through an explicit, auditable, consent-aware process. Do not use email equality as automatic account linking.
7. **Minimize and govern personal data.** Collect only fields needed for the stated hospitality purpose. Record consent and communication preferences where applicable; enforce retention, access/export, correction and deletion/anonymization policies consistent with applicable law and legal holds. Avoid placing unnecessary guest PII in audit events, outbox payloads, logs or analytics.
8. **Preserve operational history.** Reservation and financial records must not be cascade-deleted when a guest profile is corrected, anonymized or made inactive. Use restrictive relations and explicit lifecycle operations.
9. **Keep access deny-by-default.** Until the migration, ownership mapping, tenant context, RLS and query-path tests are complete, guest-linked reservation and table-booking writes remain disabled. Existing global Guest access remains blocked to tenant-scoped application roles.

## Target data contract

The following is the target contract, not a claim about the current deployed schema:

- `GuestProfile`: immutable technical ID, required `organizationId`, names/display name, lifecycle status, timestamps and only the minimal profile attributes required by the business.
- `GuestContactPoint` (if separate contact management is needed): profile ID, contact type/value, verification state, preferred flag, consent/purpose metadata and timestamps. Contact values are not globally unique.
- `Reservation` and `TableBooking`: explicit organization scope, property reference and guest-profile reference; database constraints ensure the property and profile share the same organization.
- Optional `GuestIdentityLink`: profile ID plus verified issuer/subject, with explicit linking/unlinking audit and one-to-one/many-to-one cardinality chosen only after guest portal requirements are approved. It must not be a cross-tenant lookup mechanism.

Do not add every optional entity simply because it is listed here. Introduce only the minimum tables required by approved workflows and privacy requirements.

## Migration sequence and release gates

### Gate 0 — database baseline and backup

- Confirm the exact development/staging/production database targets and credentials ownership.
- Inspect migration history and actual database schema; reconcile it with the checked-in Prisma schema.
- Take a backup and perform a restore rehearsal.
- Inventory counts and relationships for Property, Guest, Reservation and TableBooking.
- Do not reset, drop, rename, or backfill any real database during this design phase.

### Gate 1 — ownership mapping

- Establish the verified organization owner for every property.
- Map each legacy guest-linked booking to the organization owning its property.
- Produce deterministic counts for matched, ambiguous, orphaned and conflicting records.
- Resolve exceptions with the business data owner; never guess ownership from guest email or phone.
- Require zero unresolved booking-to-property ownership conflicts before cutover.

### Gate 2 — additive schema and dual validation

- Add organization-owned guest profile structures and tenant-scoped references additively.
- Backfill profiles per organization; the same legacy person may intentionally result in separate profiles in different organizations.
- Preserve old identifiers through an explicit mapping table or immutable migration report.
- Add database constraints and indexes only after validating existing rows.
- Keep the legacy table read-only and inaccessible to tenant roles during the transition.

### Gate 3 — application cutover

- Implement tenant-scoped guest profile read/write services with verified tenant context and property authorization.
- Convert reservation and table-booking workflows to the new profile reference.
- Add idempotency, audited mutations and transactional outbox events without embedding unnecessary PII.
- Test concurrent writes, cross-tenant reference attempts, duplicate contact values, cancellation and historical record retention.

### Gate 4 — enforcement and retirement

- Enable deny-by-default RLS for guest profiles and dependent booking tables under the actual least-privilege application role.
- Verify direct SQL and API access for at least two organizations and multiple properties.
- Reconcile row counts and relationship checksums against the migration report.
- Retire the global Guest table only in a separately reviewed migration after rollback and retention requirements are satisfied.

## Required tests

- Tenant A cannot read, update, link, search or infer Tenant B's guest profiles.
- Same email/phone values can exist in different organizations without cross-tenant disclosure.
- A reservation/table booking cannot reference a guest profile from another organization, including under concurrent requests.
- A property with missing or ambiguous organization ownership cannot create guest-linked bookings.
- Missing tenant context and unauthorized property membership deny access.
- Guest profile correction/deactivation does not cascade-delete reservations or financial history.
- Guest identity linking requires verified identity and explicit authorization; matching email alone is rejected.
- Logs, audit metadata, outbox payloads and exports do not leak unnecessary guest contact or identity data.
- Migration reconciliation accounts for every legacy guest and booking row, including exceptions.

## Consequences

- Tenant isolation becomes enforceable at the guest record itself rather than relying on indirect filtering through bookings.
- Duplicate guest profiles across organizations are intentional and safer than implicit cross-tenant identity resolution.
- Group-level guest recognition, loyalty portability and cross-property profiles across separate organizations require a separate explicit product, legal and consent decision; they are not implied by this ADR.
- Reservation and table-booking operational writes remain blocked until the migration and security gates are met.
- This ADR does not authorize a production migration, RLS activation, database reset, or deployment.

## Open implementation inputs

- Verified database target and migration baseline.
- Property-to-organization ownership evidence and legacy reconciliation report.
- Approved guest profile fields, retention periods and consent purposes by jurisdiction.
- Whether guest self-service/portal identity linking is in the initial release scope.
