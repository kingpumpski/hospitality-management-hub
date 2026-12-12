# Implementation Register

Status vocabulary: Not assessed · Planned · In progress · Implemented · Verified · Blocked · Deferred.

| ID | Capability | Owner | Status | Verification required |
|---|---|---|---|---|
| GHOP-001 | Repository baseline and dependency inventory | Platform | Implemented | Repeatable clean install/build |
| GHOP-002 | Modular monolith architecture and bounded contexts | Platform | Implemented | Architecture tests and ADR |
| GHOP-003 | Module capability registry and dependency validation | Platform | Implemented | Registry unit/integration tests |
| GHOP-004 | Tenant/org/brand/region/property/outlet hierarchy | Tenancy | In progress | Additive migration, ownership backfill and PostgreSQL isolation tests |
| GHOP-005 | Authentication, MFA and session lifecycle | Identity | Supabase Auth selected; integration pending approved project configuration | Verified server-side sessions, TOTP MFA, revocation, CSRF and security tests |
| GHOP-006 | RBAC/ABAC and scoped authorization | Identity | In progress | Database-backed role tests and verified identity adapter |
| GHOP-007 | Audit trail and privileged action history | Governance | In progress | Immutable audit policy and transactional tests |
| GHOP-008 | PostgreSQL migration baseline and RLS | Data | Blocked pending database review | Clean DB + existing-data migration and RLS tests |
| GHOP-009 | Shared design tokens and accessible shell | UX Platform | In progress | WCAG and responsive tests |
| GHOP-010 | Per-module visual and interaction systems | UX Platform + modules | Planned | Module-specific acceptance review |
| GHOP-011 | Catalog, menus and price books | Catalog | Planned | Domain and persistence tests |
| GHOP-012 | Orders, POS and kitchen routing | Commerce | Planned | End-to-end restaurant workflow |
| GHOP-013 | Payment lifecycle and provider adapters | Billing | In progress | Provider-independent authorization/capture/refund policy implemented; durable idempotency, webhook verification, persistence, provider adapters and reconciliation remain. |
| GHOP-014 | General ledger and cash control | Finance | In progress | Balanced journal and cash reconciliation policies implemented; tenant-scoped persistence, account lifecycle, approval workflow, audit and PostgreSQL integration remain. |
| GHOP-015 | Inventory, recipes and procurement | Supply Chain | In progress | Stock valuation, FIFO consumption, recipe batch costing, goods receipt and three-way supplier invoice matching policies implemented; purchase persistence, approvals, supplier integrations and valuation ledger posting remain. |
| GHOP-016 | Restaurant/bar/pub/club/cafeteria contexts | Service Operations | In progress | Table service session and kitchen ticket lifecycle policies implemented; table allocation persistence, POS workflow, kitchen dispatch adapters and operational UI remain. |
| GHOP-017 | Hotel PMS and reservation concurrency | Accommodation | In progress | Reservation lifecycle, half-open stay validation and room-conflict policy implemented; tenant-owned guest persistence, transactional room locking and booking APIs remain. |
| GHOP-018 | Housekeeping, laundry and room service | Accommodation Ops | In progress | Room-task persistence, tenant-scoped task APIs, audited transitions, optimistic concurrency and candidate RLS tests added; CI verification pending. Browser workflow, checklist templates, room-readiness projection, laundry/room-service workflows, production migration and deployment remain. |
| GHOP-019 | Events, catering and venue scheduling | Events | Planned | Resource conflict tests |
| GHOP-020 | HR, rostering and attendance | Workforce | In progress | Shift assignment, skill matching, approved-leave exclusion, rest-period and seven-day work-limit policies implemented; roster generation, attendance capture, payroll and workforce persistence remain. |
| GHOP-021 | CRM, loyalty and guest experience | CRM | Planned | Consent and identity matching tests |
| GHOP-022 | Workflow, approvals and maker-checker | Workflow | In progress | Provider-independent maker-checker policy implemented; durable workflow persistence, authorization, audit/outbox, idempotency and notification delivery remain. |
| GHOP-023 | Notifications, messaging and escalation | Communications | Planned | Delivery/idempotency tests |
| GHOP-024 | Documents, retention and secure exports | Documents | Planned | Access and retention tests |
| GHOP-025 | Reporting, analytics and AI decision support | Intelligence | Planned | Metric reconciliation and AI safety tests |
| GHOP-026 | Offline POS synchronization | Edge Platform | Planned | Disconnect/restart/replay tests |
| GHOP-027 | Hardware and device abstraction | Integrations | Planned | Driver contract tests |
| GHOP-028 | API marketplace and provider integrations | Integrations | Planned | Contract/webhook tests |
| GHOP-029 | SaaS subscription and franchise controls | Platform | Planned | Entitlement enforcement tests |
| GHOP-030 | Ghana localization and jurisdiction adapters | Localization | Planned | Verified jurisdiction configuration |
| GHOP-031 | Security, performance, backup and release gates | Reliability | Planned | Evidence-backed release review |
| GHOP-032 | Property configuration lifecycle | Property configuration | In progress | Tenant-scoped update, audit/outbox, idempotency and PostgreSQL integration tests |
| GHOP-033 | Role assignment scope policy | Identity and security | In progress | PostgreSQL constraints and cross-tenant integration tests |
| GHOP-034 | Hotel PMS room availability query | Accommodation | In progress | PostgreSQL query tests, property authorization and reservation overlap verification |
| GHOP-035 | Housekeeping room status board | Accommodation Ops | In progress | PostgreSQL query tests, property authorization and task lifecycle integration |
| GHOP-036 | PMS and housekeeping operational workspace UI | UX Platform + modules | In progress | Browser tests, authenticated API integration and accessibility review |
| GHOP-037 | PostgreSQL role assignment integrity tests | Data and security | In progress | Production-baseline migration review, RLS tests and backup/restore evidence |
| GHOP-038 | PostgreSQL tenant RLS isolation verification | Data security | In progress | Application tenant-context propagation, guest identity redesign and production role review |
| GHOP-039 | Transaction-local tenant context propagation | Security and data access | In progress | Full Prisma query-path audit and live identity-provider integration |
| GHOP-040 | Isolated outbox worker database principal | Reliability and data security | Verified in disposable PostgreSQL CI | PR #10 merged; dedicated `OUTBOX_DATABASE_URL`, least-privilege `ghop_worker` role, restricted table grants, handler-filtered claims and worker integration test. Production role provisioning and worker deployment remain pending. |
| GHOP-041 | Tenant-owned guest profile architecture | CRM, Data and Security | Design accepted; ADR-0003 recorded; implementation blocked | Confirmed database baseline, ownership mapping, additive migration, RLS and guest workflow integration tests |
| GHOP-042 | Managed identity provider selection | Identity and Platform Security | Supabase Auth selected; integration pending | Approved Auth project, pinned SSR packages, verified issuer/subject, TOTP MFA, session lifecycle and route/browser tests |

## Implemented engineering foundations

- 30 registered module destinations with registry-backed navigation.
- Shared not-found, loading and recoverable error pages.
- Versioned workspace catalogue, workspace metadata, system health and protected property API routes.
- Shared server-only Prisma client.
- Provider-neutral identity adapter contract, intentionally deny-by-default until a provider is configured.
- Database-backed active membership resolution and organization/property-scoped role permissions.
- Additive Prisma models for organization, identity, memberships, roles, permissions, audit and outbox.
- Property service applies both property membership and organization ownership filters.
- Tenant context is now resolved in two stages: verified issuer/subject claims establish identity context for membership discovery, then the selected organization ID is set transaction-locally for tenant-scoped reads and audited mutations. The shared helper is used by property, membership, role, PMS and housekeeping services; system/worker query paths still need separate review.
- Read-only, cursor-paginated organization membership directory enforces `organization.membership.view` and scopes all records to the verified tenant.
- Organization role catalogue and custom-role creation enforce tenant ownership; creation requires `organization.roles.manage`, audit/outbox transaction and idempotency key.
- Role permission delegation is deny-by-default: a role manager may grant only permission codes already held by that actor; unit tests are included in CI.
- Role-assignment preflight policy rejects scope mismatches, inactive memberships, platform-role assignment through tenant memberships, and cross-organization references; unit tests run in CI. PostgreSQL constraints remain mandatory before assignment APIs are enabled.
- Property creation enforces `property.create`, validates business type/timezone, scopes ownership to the trusted tenant, supports idempotency replay, and commits audit/outbox records atomically.
- Property configuration updates are PATCH-only, require `property.update` on an assigned property, allow only name/type/address/timezone, validate input, and atomically record audit/outbox events with idempotency conflict detection. No property deletion/archive or ownership reassignment is exposed.
- Hotel PMS exposes a read-only, tenant-scoped room availability query requiring `pms.rooms.view`. It uses explicit-timezone ISO timestamps, half-open stay intervals, excludes cancelled/checked-out/no-show reservations from conflicts, paginates room results and does not expose guest details or claim operational readiness.
- Housekeeping exposes a read-only, tenant-scoped room status board requiring `housekeeping.rooms.view`, with room counts by status and lanes for ready, cleaning, inspection and out-of-service. Task assignment, cleaning checklists and status transitions are not represented as implemented because the current schema has no housekeeping task entity.
- Hotel PMS and housekeeping routes now have dedicated client workspaces that load accessible properties, call their read APIs, display loading/error/empty states and paginate results. The UI reports identity/tenant/permission blockers instead of fabricating data.
- Housekeeping exposes a read-only, tenant-scoped room status board requiring `housekeeping.rooms.view`, with room counts by status and lanes for ready, cleaning, inspection and out-of-service. Task assignment, cleaning checklists and status transitions are not represented as implemented because the current schema has no housekeeping task entity.
- Idempotent permission seed ensures property, membership and organization-role permission definitions without assigning them to roles.
- Atomic audited transaction helper writes domain changes, audit events and outbox events together.
- Outbox worker primitive supports leased batch claims, SKIP LOCKED concurrency, retry backoff and terminal failure state; activation is blocked pending migration, delivery handlers and scheduler.
- Read-only PostgreSQL tenant-foundation preflight inventories schema, migration metadata, RLS flags, legacy property ownership, role-assignment cardinality, role-scope/tenant consistency and indexes; it performs no data or schema changes.
- CI validates the Prisma schema, tests module/access/role delegation/role assignment/room availability/housekeeping policies, and generates the Prisma client before typecheck/build.
- CI provisions a disposable PostgreSQL 16 service, pushes the Prisma schema into that isolated database, applies the proposed role-assignment guardrail SQL and runs integration tests for assignment scope, tenant consistency and invalidating updates. This does not alter a user or production database.
- CI also applies candidate tenant RLS policies to the disposable PostgreSQL service and tests missing-context denial, tenant-separated property/room reads, cross-tenant write rejection and blocked direct access to the legacy global Guest table. These policies are not active in application databases because transaction-local tenant context propagation is not yet implemented across all query paths.

- Hotel PMS availability results now support local search, reservation-conflict filtering and room/floor/status sorting across the pages loaded in the current search. These controls do not change server queries, reservation records or pagination semantics.

- Housekeeping task persistence now has an organization/property/room-scoped Prisma model, active-property-member assignment checks, supervisor/assignee/independent-inspector transition enforcement, optimistic version checks, audited transactional writes and outbox events. API routes expose task listing, creation and transitions; candidate RLS and disposable PostgreSQL isolation/ownership tests are included. This is not yet live-migrated or deployed, and task notifications/checklists/UI/room-readiness projections remain outstanding.

These items are code foundations. They are not evidence that a database migration, production identity provider, MFA, RLS, operational transaction or deployment has been activated.

## Evidence rule
Do not mark a row Verified from code inspection alone. Link test runs, migration checks, screenshots or operational evidence in the relevant module record.

| GHOP-043 | Database-independent module scope planner | Platform configuration and onboarding | Implemented in code; CI verification pending | Business-type filtering and dependency-first preview use the typed module registry. The tool is explicitly non-persistent and does not activate modules or alter tenant configuration. |


| GHOP-044 | Currency-safe money and decimal conversion primitives | Commerce platform | Implemented; CI verification pending | Integer minor-unit arithmetic, currency mismatch protection, basis-point rates and explicit rounding tests. Currency exponent is supplied by the caller; do not assume every currency has two decimals. |
| GHOP-045 | Catalog item and effective price policy | Catalog | Implemented; CI verification pending | SKU normalization and collection-level uniqueness, required-field validation, non-negative prices, explicit-timezone effective timestamps and non-overlapping half-open price periods. Persistence, tax jurisdiction and authorization remain separate work. |
| GHOP-046 | Order lifecycle and deterministic totals policy | Commerce | Implemented; CI verification pending | Explicit order state transitions, line validation, discounts, tax basis points and thousandth-unit fractional quantities with integer rounding. Payment capture and fulfillment side effects are not performed by this policy. |
| GHOP-047 | Inventory movement and transfer policy | Supply Chain | Verified in disposable CI | Validated receipts/issues/adjustments, thousandth-unit stock arithmetic, negative-stock guard and quantity-conserving transfer preview. Durable ledger posting and concurrency controls remain application/database responsibilities. |
| GHOP-048 | Provider-independent payment lifecycle policy | Billing | Implemented; CI verification pending | Explicit authorization, partial/full capture, partial/full refund, cancellation and failure transitions; integer money invariants and bounded remaining balances. Provider calls, durable idempotency, webhook verification and ledger posting remain separate integration work. |

### Commerce and inventory domain contract

The initial commerce domain layer is deliberately pure TypeScript and independent of Prisma, HTTP handlers and payment providers:

- Money is stored in integer minor units with an explicit three-letter currency code. Currency exponent is caller-supplied during decimal conversion; two decimal places are not universal.
- Percentages use integer basis points and an explicit rounding rule.
- Catalog prices have effective periods. Overlapping active periods for one item are rejected.
- Order state changes are constrained by an explicit transition graph. Payment state is a separate future bounded context and must not be conflated with order fulfillment.
- Fractional sale and stock quantities use integer thousandths to support weighed and measured hospitality goods without floating-point stock arithmetic.
- Inventory transfers are balanced quantity movements. A persistence adapter must post both sides atomically and enforce concurrency/locking at the database boundary.
- These policies validate business decisions; they do not persist records, authorize actors, reserve stock, capture payments, or claim that an operation succeeded.


### Finance domain contract

- Journal drafts require an organization, source reference, explicit-timezone effective instant, at least two lines, active chart accounts, one-sided positive debit/credit lines and exact equality of debit and credit totals in one currency.
- Posting is permitted only when the effective instant falls within a valid open accounting period. The policy validates the decision; database transactions must still lock/check period state during posting to prevent close-versus-post races.
- Reversal drafts invert every original debit and credit without mutating the original. The persistence layer must enforce one authorized reversal per original journal, record the actor/reason and post the reversal into an open period.
- Cash reconciliation computes opening float + receipts - refunds - paid-outs, compares the counted cash and flags variances above a configured approval threshold. It does not post journals or authorize cash adjustments.
- These are pure domain policies, not a live ledger. Account hierarchy, normal-balance reporting, tenant isolation, posting idempotency, maker-checker approval, audit/outbox, period-close controls and database-backed concurrency are still required before operational use.


### Payment lifecycle contract

The payment domain is independent of order fulfillment and payment-provider SDKs. A payment snapshot tracks requested, authorized, captured and refunded amounts separately in one currency. Authorization cannot exceed the requested amount; captures cannot exceed the remaining authorization; refunds cannot exceed the captured balance. Partial captures and refunds are represented explicitly. State transitions are allow-listed and terminal states cannot be reopened by this policy. This is a deterministic domain policy only: it does not call a provider, persist a payment, claim settlement, process a webhook, or guarantee idempotency across concurrent requests. The application adapter must implement provider-specific idempotency keys, signed webhook verification, transactional locking, audit/outbox recording and reconciliation.


### Restaurant service and kitchen contract

- Service sessions are scoped to organization, property and outlet, support multiple table identifiers and validate unique table membership and covers.
- Session payment balance is calculated from unique captured-payment references; settlement requires exact payment coverage and rejects both outstanding balances and overpayments. Payment capture itself remains in the separate payment bounded context.
- Kitchen tickets validate their source order, property, outlet, station, timestamp and unique positive-quantity order lines. Their lifecycle is explicit from new through served, with terminal states.
- Cancellation after kitchen acceptance is an exception workflow, not an ordinary transition. The domain policy identifies when an exception is required but does not authorize it.
- Table occupancy locking, session persistence, POS order integration, kitchen routing, real-time updates, payment posting, audit/outbox and role-based approvals remain application/database responsibilities.


### Inventory valuation and recipe costing contract

- Stock extension costs use integer minor units and thousandth quantities with integer half-up rounding.
- Moving weighted-average unit cost uses exact integer arithmetic; inventory value is derived from quantity and average cost.
- FIFO consumption previews deterministic oldest-first layer consumption and returns remaining layer balances without mutating inputs. A database adapter must lock and persist layer consumption atomically to prevent concurrent overselling.
- Recipe costing aggregates ingredient quantities and unit costs for a batch and normalizes the batch cost to one whole output unit. Yield, waste, trim loss, labor, utilities, tax and selling-price decisions require explicit future domain policies; this calculation does not invent them.
- No stock or recipe records are persisted and no purchase, issue, transfer or journal is posted by these policies.


### Hotel reservation contract

- Reservations require organization/property scope, an opaque tenant-owned guest profile reference, one or more unique room identifiers and explicit-timezone check-in/check-out instants.
- Stay intervals are half-open: a room becomes available at the prior guest's checkout instant.
- Pending, confirmed and checked-in reservations block overlapping room/time windows. Cancelled, checked-out and no-show reservations do not.
- Conflicts are checked across all requested rooms and within the same property. Corrupt blocking reservation dates fail closed instead of being silently ignored.
- State transitions are explicit; no-show is allowed only for a confirmed reservation at or after its check-in instant.
- This policy is not a booking transaction. Concurrent booking protection requires database exclusion/locking constraints, tenant-scoped authorization, idempotency, audit/outbox and a confirmed tenant-owned guest-profile migration. The existing global Guest model remains a blocker for enabling guest-linked writes.


### Housekeeping task lifecycle contract

- Tasks are scoped to organization, property and room and move through pending, assigned, in-progress, blocked, completed, inspected, rework-required or cancelled states.
- Supervisors assign/reassign and cancel unstarted tasks; only the assigned staff member may progress, block or complete work.
- Inspection is a separate actor role and cannot be performed by the staff member who completed the task. Failed inspection requires a reason and routes the task back through supervisor reassignment.
- Blocking and rework reasons are explicit; terminal inspected/cancelled tasks cannot be reopened through ordinary transitions.
- This policy does not persist tasks, assign real staff, change room status or assert room readiness. Those operations require tenant-scoped authorization, audit/outbox, concurrency-safe persistence, operational checklists and browser workflows.


| GHOP-049 | Purchase receipt and supplier invoice three-way match | Procurement | Implemented; CI verification pending | Purchase order approval, controlled over-receipt tolerance, cumulative goods receipt, supplier identity/currency validation, received-quantity matching and unit-price tolerance. Persistence, approval authorization, invoice posting and supplier integrations remain. |

### Procurement matching contract

- Purchase orders require organization/property/supplier scope, a currency and positive integer-thousandth line quantities with integer-minor-unit prices.
- Goods receipts can be recorded only against approved or partially received orders. Receipt quantities are cumulative and cannot exceed the ordered amount plus an explicitly configured per-line over-receipt tolerance.
- Supplier invoices must match the purchase-order supplier and currency. Three-way matching prevents invoicing quantities that have not been received or have already been invoiced, and enforces a configured unit-price variance tolerance.
- All calculations are deterministic domain previews. They do not persist receipts, approve invoices, create supplier liabilities, post inventory or ledger journals, or trigger payments. Transactional adapters must enforce idempotency, tenant isolation, audit/outbox, concurrency and maker-checker controls.


| GHOP-051 | Maker-checker approval lifecycle policy | Workflow | Implemented; CI verification pending | Draft submission, immutable approver routing snapshot, same-tenant active approver checks, self-approval prevention, quorum, rejection, cancellation and optimistic version checks. Persistence, audit/outbox and notification delivery remain. |
| GHOP-050 | Workforce shift assignment and coverage policies | Workforce | Implemented; CI verification pending | Property-scoped skill validation, active-staff eligibility, approved leave blocking, pending-leave warning, overlap prevention, configurable rest/work-hour limits and shift coverage assessment. Persistence, roster optimization, attendance and jurisdiction-specific labor rules remain. |

### Maker-checker approval contract

- Approval requests snapshot organization/property scope, resource identity, requester, eligible approvers and required quorum.
- The requester cannot approve their own request. Only active same-organization eligible approvers may decide, and each approver may decide once.
- Rejection terminates immediately; approval occurs only when the configured quorum is met. Requester cancellation is limited to draft/pending requests.
- Every transition increments an optimistic version. Production adapters must compare-and-swap and write immutable audit/outbox records transactionally.
- Routing thresholds and legal sign-off rules are supplied by configuration; the policy does not invent jurisdictional requirements.

### Workforce scheduling contract

- Shifts require explicit-timezone start/end instants and are scoped to an organization and property.
- Only active staff assigned to the same organization/property and holding all required skill codes are eligible.
- Approved leave blocks assignment; pending leave produces a warning for review; rejected leave does not block.
- Existing overlapping assignments fail closed. Minimum rest and seven-day work-minute limits are explicit configuration inputs rather than universal legal assumptions.
- Coverage assessment checks active assigned headcount and skill coverage. It does not auto-generate a roster or claim staffing is adequate beyond the supplied minimums and skills.
- Production roster assignment must add database-backed concurrency, tenant authorization, approval/audit, local labor-rule configuration and attendance integration.


| GHOP-052 | Event venue resource booking and lifecycle policy | Events | Implemented; CI verification pending | Explicit-timezone intervals, tenant/property resource scope, overlap detection for confirmed/in-progress bookings, half-open boundary handling and event lifecycle transitions. Persistence, quotation/pricing, capacity rules, staffing and transactional booking remain. |
| GHOP-053 | Facilities maintenance work-order lifecycle | Facilities | Implemented; CI verification pending | Tenant/property/asset validation, manager approval and assignment, assigned-technician execution, hold/completion controls and terminal-state enforcement. Asset registry, parts reservation, persistence, audit and preventive scheduling remain. |
| GHOP-054 | Food-safety temperature assessment and corrective action | Food safety | Implemented; CI verification pending | Configurable temperature limits, explicit-timezone observation validation, deviation classification and independent corrective-action verification. Jurisdictional thresholds, sensor integrations, evidence storage and audited persistence remain. |

### Events and venue scheduling contract

- Event bookings are scoped to organization, property and one or more unique venue resources.
- Explicit-timezone intervals use half-open overlap semantics; confirmed and in-progress events block the same resource, while cancelled and non-confirmed enquiries do not.
- Event lifecycle transitions are explicit and confirmation fails when an existing blocking booking conflicts.
- Capacity, setup/teardown buffers, quote acceptance, staffing, deposits and persistence are intentionally not inferred by this policy.

### Facilities work-order contract

- Work orders require tenant/property/asset identity and unique optional parts references.
- Managers approve and assign; only the assigned technician can start or complete work. Cross-property actors and unauthorized state transitions are rejected.
- The policy does not reserve parts, update asset availability, calculate maintenance cost or persist work. Those require authenticated transactional adapters and audit/outbox records.

### Food-safety observation and corrective-action contract

- Temperature observations are assessed against caller-supplied limits; no universal or jurisdiction-specific temperature threshold is hard-coded.
- Measurements, configured limits and explicit-timezone recording instants are validated before compliance is assessed.
- Corrective actions require an owner and linked observation. Verification must be performed by an authorized reviewer distinct from the action owner.
- Device ingestion, calibrated-instrument records, evidence attachments, legal retention and production alerting remain integration/persistence work.


| GHOP-055 | Hotel guest folio posting and settlement policy | Hotel PMS / Front desk | Implemented; CI verification pending | Tenant/property/guest-scoped charge, payment and credit entries; source idempotency; currency-safe balance calculation; overpayment prevention and zero-balance close. Database-backed folio posting, tax/service-charge rules, payment gateway settlement and ledger integration remain. |

### Guest folio operational contract

- Folios and entries are scoped to the same organization, property and tenant-owned guest profile.
- Entries use integer minor-unit amounts in the folio currency and require explicit-timezone timestamps and source identifiers.
- Charge, payment and credit entries are append-only domain records. Duplicate entry IDs or duplicate source/type pairs are rejected to support idempotent persistence adapters.
- Payments and credits cannot exceed the outstanding balance; folios can close only at a zero balance.
- This policy is a deterministic domain layer, not a database transaction. Production posting must atomically persist entries, payment/ledger references, audit and outbox events with concurrency protection.
