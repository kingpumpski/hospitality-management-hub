# ADR-0002: Tenant identity, membership and data isolation

- Status: Accepted as the target architecture; implementation pending.
- Date: 2026-12-10
- Scope: Global Hospitality Operations Platform

## Context

GHOP must support independent hospitality operators, multi-property groups, franchise structures and multiple outlets while preventing one organization from accessing another organization's data. The existing MVP schema has Property and operational records but no organization ownership, identity membership, role assignments or row-level security.

The current repository does not establish an authentication provider. This decision therefore separates the identity-provider adapter from the platform's authorization and tenant model.

## Decision

### 1. Ownership hierarchy

Use the following ownership model:

`Organization -> Property -> Outlet -> Department -> Terminal`

- An organization is the tenant and legal/business owner boundary.
- A property belongs to exactly one organization.
- Outlets and operational locations belong to a property.
- Every tenant-owned record carries an explicit organization scope, directly or through a rigorously enforced parent relation.
- A user may belong to multiple organizations and may have different property assignments in each.

### 2. Provider-neutral identity

Represent an external identity using the stable pair `issuer + subject`, not email address. Email and phone are contact attributes and may change or be shared; they are not tenant ownership keys.

The platform identity adapter must:
- Verify the upstream session/token server-side.
- Map the verified issuer/subject pair to an internal user record.
- Reject inactive, revoked or unlinked identities.
- Never accept a user ID, role list or permission list from browser state as proof of identity.

The concrete provider is a separate deployment decision and must be selected before authentication implementation.

### 3. Membership and authorization

Use explicit organization membership and property membership records, with status, validity dates and role assignments. Roles map to permission identifiers; server services evaluate explicit permissions and tenant/property scope.

The access evaluator added in `src/security/access-control.ts` is a pure policy primitive. It does not authenticate users or retrieve membership. Its context must be assembled from verified identity and trusted database records on the server.

No broad platform-admin bypass is permitted. Exceptional support access must be time-limited, separately authorized, purpose-recorded and audited.

### 4. Tenant isolation

Enforce isolation at multiple layers:
1. Tenant/property scope is resolved server-side.
2. Every service/API query applies the resolved scope.
3. Database constraints prevent cross-tenant parent/child relationships.
4. PostgreSQL row-level security (RLS) provides a second enforcement layer.
5. Audit events capture actor, tenant, property, action and target.

A client-side module menu or permission check is never an authorization boundary.

### 5. Legacy-data transition

Existing Property, Guest, Room, Reservation, RestaurantTable, TableBooking and StaffMember rows must be inventoried and backfilled before tenant isolation becomes mandatory. No legacy operational row may remain ownerless when tenant-scoped operations are enabled.

Do not enable strict RLS or make tenant ownership non-null until the backfill has been verified and a rollback plan exists.

## Consequences

- Users can work across multiple organizations without sharing records between them.
- Global email uniqueness must not be used as an organization ownership rule.
- Existing Guest email uniqueness and other global constraints require review before tenant-scoped uniqueness is introduced.
- Every new operational model must declare its tenant ownership and access policy.
- Authentication provider selection remains an explicit implementation prerequisite.

## Alternatives rejected

- Treating each Property as a tenant: rejected because it cannot naturally represent a multi-property operator with shared finance, workforce, CRM and procurement.
- Trusting a tenant ID sent by the browser: rejected because it is user-controlled input.
- Relying only on UI permissions: rejected because direct API/database access bypasses the UI.
- Using email as the permanent identity key: rejected because email is mutable and not a stable identity-provider subject.
