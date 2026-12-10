# Implementation Register

Status vocabulary: Not assessed · Planned · In progress · Implemented · Verified · Blocked · Deferred.

| ID | Capability | Owner | Status | Verification required |
|---|---|---|---|---|
| GHOP-001 | Repository baseline and dependency inventory | Platform | Implemented | Repeatable clean install/build |
| GHOP-002 | Modular monolith architecture and bounded contexts | Platform | Implemented | Architecture tests and ADR |
| GHOP-003 | Module capability registry and dependency validation | Platform | Implemented | Registry unit/integration tests |
| GHOP-004 | Tenant/org/brand/region/property/outlet hierarchy | Tenancy | Planned | PostgreSQL isolation tests |
| GHOP-005 | Authentication, MFA and session lifecycle | Identity | Not assessed | Auth and session security tests |
| GHOP-006 | RBAC/ABAC and scoped authorization | Identity | In progress | Deny-by-default permission tests and verified identity adapter |
| GHOP-007 | Audit trail and privileged action history | Governance | Planned | Tamper/authorization tests |
| GHOP-008 | PostgreSQL migration baseline and RLS | Data | Blocked pending schema review | Clean DB + existing-data migration |
| GHOP-009 | Shared design tokens and accessible shell | UX Platform | In progress | WCAG and responsive tests |
| GHOP-010 | Per-module visual and interaction systems | UX Platform + modules | Planned | Module-specific acceptance review |
| GHOP-011 | Catalog, menus and price books | Catalog | Planned | Domain and persistence tests |
| GHOP-012 | Orders, POS and kitchen routing | Commerce | Planned | End-to-end restaurant workflow |
| GHOP-013 | Payment lifecycle and provider adapters | Billing | Planned | Idempotency and reconciliation tests |
| GHOP-014 | General ledger and cash control | Finance | Planned | Balanced journal/property tests |
| GHOP-015 | Inventory, recipes and procurement | Supply Chain | Planned | Stock valuation and variance tests |
| GHOP-016 | Restaurant/bar/pub/club/cafeteria contexts | Service Operations | Planned | Business-type workflow suites |
| GHOP-017 | Hotel PMS and reservation concurrency | Accommodation | Planned | Double-booking concurrency tests |
| GHOP-018 | Housekeeping, laundry and room service | Accommodation Ops | Planned | Status transition tests |
| GHOP-019 | Events, catering and venue scheduling | Events | Planned | Resource conflict tests |
| GHOP-020 | HR, rostering and attendance | Workforce | Planned | Policy and schedule tests |
| GHOP-021 | CRM, loyalty and guest experience | CRM | Planned | Consent and identity matching tests |
| GHOP-022 | Workflow, approvals and maker-checker | Workflow | Planned | Bypass and self-approval tests |
| GHOP-023 | Notifications, messaging and escalation | Communications | Planned | Delivery/idempotency tests |
| GHOP-024 | Documents, retention and secure exports | Documents | Planned | Access and retention tests |
| GHOP-025 | Reporting, analytics and AI decision support | Intelligence | Planned | Metric reconciliation and AI safety tests |
| GHOP-026 | Offline POS synchronization | Edge Platform | Planned | Disconnect/restart/replay tests |
| GHOP-027 | Hardware and device abstraction | Integrations | Planned | Driver contract tests |
| GHOP-028 | API marketplace and provider integrations | Integrations | Planned | Contract/webhook tests |
| GHOP-029 | SaaS subscription and franchise controls | Platform | Planned | Entitlement enforcement tests |
| GHOP-030 | Ghana localization and jurisdiction adapters | Localization | Planned | Verified jurisdiction configuration |
| GHOP-031 | Security, performance, backup and release gates | Reliability | Planned | Evidence-backed release review |

## Newly implemented communication foundation

- Shared Prisma server client.
- Deny-by-default trusted tenant-context contract.
- Property read service scoped to trusted property IDs.
- Versioned workspace catalogue, workspace metadata, database health and protected property API routes.
- Shared not-found, loading and recoverable error pages.
- Page/API/database contracts documented in `docs/DATA_ACCESS_CONTRACT.md`.

These are infrastructure foundations, not proof of configured authentication, production database connectivity, tenant persistence, RLS or operational transactions.

## Evidence rule
Do not mark a row Verified from code inspection alone. Link test runs, migration checks, screenshots or operational evidence in the relevant module record.
