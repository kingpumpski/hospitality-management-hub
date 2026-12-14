# Cross-module operational workflow, permissions and communication model

## Scope

The catalogue covers every registered GHOP module. It is the shared contract layer for module workflows, role templates, permissions and asynchronous inter-module communication. It does not claim that every workflow has a persisted transaction API or that every external integration is configured.

## Permission model

- `src/security/permission-catalog.json` is the single source of truth for 200+ granular permission definitions and tenant/platform-scoped role templates.
- `src/security/permission-catalog.ts` exposes typed lookups, integrity checks and a safe template-instantiation guard.
- `prisma/seed.cjs` seeds permission definitions only. It does not automatically assign permissions or roles to members.
- Organization and property scope are separate. Platform permissions are isolated to platform-scoped roles.
- A role template can only be instantiated by an actor who already holds every permission in the template. The template does not bypass existing delegation checks.
- Sensitive permissions such as platform support access, credential rotation and data export approval are not automatically granted by broad operational templates.
- UI visibility is not authorization. Every API, service, background worker, export and realtime subscription must enforce the same permission and tenant/property scope server-side.

## Role templates

The catalogue provides 30 starter templates: organization owner, general manager, property manager, front-desk manager/agent, housekeeping manager/attendant, restaurant manager/server-cashier, kitchen manager/chef, inventory manager/storekeeper, procurement manager, finance manager/accountant, HR manager, maintenance manager/technician, food-safety officer, events manager, guest-experience manager, auditor, analyst, communications operator, document controller, integration administrator, security administrator, privacy officer and platform administrator.

These are templates, not automatically provisioned database roles. The authenticated GET /api/v1/roles/templates endpoint exposes non-platform templates and permission definitions to members holding organization.roles.view. Its POST method instantiates organization-scoped templates only when the actor already holds every permission in the template; property-scoped role instantiation and member assignment remain separate, audited work. Organization-specific role creation and member assignment must remain an explicit, audited, tenant-authorized workflow. Platform administration does not automatically confer tenant financial or guest-data access.

## Operational workflows

`src/modules/operational-workflows.ts` expands every module's workspace blueprints into workflow contracts with:
- Stable module/workflow identifiers and descriptions.
- Lifecycle stages appropriate to guest journeys, operational tasks, approvals, deliveries and reporting.
- Required module dependencies.
- Explicit view/start/execute permission keys.
- Maker-checker approval permission for sensitive procurement, finance, workflow, document, integration and platform operations.
- Workflow start/completion event hooks.
- Existing readiness classification and prerequisite notes retained from workspace blueprints.

A workflow marked `policy_ready` means its domain policy exists; it does not imply a live database-backed user journey. `foundation` and `integration_pending` are explicit unfinished states, not hidden behind a successful-looking UI.

## Cross-module communication

`src/modules/integration-contracts.ts` defines versioned domain event contracts. `src/modules/event-router.ts` creates a permission-checked, dependency-aware dispatch plan with per-consumer idempotency keys; it does not perform external side effects. Each event has one owning module, authorized consumers, a required publisher permission, a data classification and an allow-list of payload fields.

The common envelope requires:
- Stable event and idempotency identifiers.
- Organization and optional property context.
- Correlation and optional causation identifiers.
- Actor identity where applicable.
- UTC timestamp and schema version.
- A minimal, allow-listed payload.

Events should carry references and state changes, not guest contact details, payment credentials, tokens or secrets. Consumers must re-authorize access to referenced records, enforce tenant/property scope, be idempotent and tolerate at-least-once delivery. Use the existing transactional outbox so the business mutation, audit event and event enqueue commit atomically. Never make a remote call inside the database transaction.

## Recommended event choreography

- Reservation confirmed -> front desk arrival queue, housekeeping planning, CRM timeline and guest communications.
- Stay checked in/out -> housekeeping room turnover, room-service eligibility, folio and guest-service updates.
- POS order placed -> kitchen/bar routing, inventory consumption reservation, finance posting and order-status communication.
- Kitchen ticket completed -> POS/restaurant/room-service fulfilment state.
- Stock threshold crossed -> procurement requisition suggestion and kitchen/management alert.
- Purchase order approved / goods receipt accepted -> finance matching and inventory ledger updates.
- Payment posted / finance period closed -> governed analytics and executive reporting.
- Shift published -> affected department work queues and authorized staff notifications.
- Guest consent updated -> immediate suppression or permissioned update of downstream messaging preferences.
- Corrective action opened -> workflow escalation, accountable owner and compliance monitoring.
- Document approved -> controlled-document distribution to authorized subscribers.
- Integration delivery failed -> retry policy, operational alert and provider health monitoring.

## Execution and release gates

1. Complete authoritative database baseline reconciliation and additive migration review before creating workflow persistence tables or applying permission seeds to production.
2. Add server-side workflow definition/instance/task services with versioned optimistic concurrency, idempotency, tenant context, property scope, maker-checker separation and atomic audit/outbox writes.
3. Provision roles and assignments only through authenticated tenant administration. Require active membership, scope compatibility, actor delegation authority and independent approval for high-risk grants.
4. Add event-specific outbox handlers and consumer inbox/deduplication records. Validate replay, retry, dead-letter, ordering and cross-tenant negative cases.
5. Replace local fixture interactions in module workspaces with the owning module's API and service.
6. Add end-to-end tests for each business journey and its cross-module consequences before marking it operational.
7. Do not apply diagnostic SQL or candidate RLS policies directly to production.
