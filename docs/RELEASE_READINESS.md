# Release Readiness

Current status: **Not production ready.** The consolidated UI/platform workstreams are merged to `main`, and the CI pipeline passes, but the product still has material persistence, operational-domain, deployment and assurance gaps.

Last evidence refresh: 2026-12-14  
Main integration commit: `2c5122427eed12543847c782ada78bde7ff981d5`

| Gate | Current status | Evidence / remaining work |
|---|---|---|
| Architecture and bounded contexts | Foundation in progress | Module registry, workspace contracts and ADRs exist; many operational contexts remain policy/readiness foundations rather than complete use cases. |
| Build, typecheck and lint | **Verified in CI** | Quality workflow passed on the exact merged PR head; includes TypeScript, lint and production build. Re-run on subsequent changes. |
| PostgreSQL migration baseline | **Blocked** | No verified deployable migration sequence or authoritative database baseline is established. Diagnostic SQL is test-only. |
| Tenant isolation and RLS | **CI candidate verified; production blocked** | Disposable PostgreSQL tests exercise proposed RLS policies and tenant boundaries. Production role provisioning, full query-path coverage, baseline migration and live database verification remain outstanding. |
| Authentication and sessions | **Code foundation present; live verification blocked** | Supabase SSR cookie/session and verified-claims adapter are implemented. Hosted redirect, recovery, SMTP, MFA, revocation and deployment configuration have not been verified. |
| Authorization | **Catalogue foundation complete; enforcement partial** | 207 permission definitions and 28 scoped role templates are catalogued and tested. Role templates are not assigned automatically; property-role assignment and complete route/job/export/realtime enforcement remain outstanding. |
| Audit and outbox | **Foundation present; operational rollout incomplete** | Transactional audit/outbox patterns and isolated worker tests exist. Production worker credentials, delivery, retries, monitoring and retention require deployment validation. |
| Financial integrity | Not implemented end-to-end | No complete double-entry ledger, close/reopen controls, settlement reconciliation or financial invariants across live workflows. |
| Reservation concurrency | **Disposable CI candidate verified; production blocked** | PR #53 added a PostgreSQL exclusion-constraint candidate and tests for overlap, same-day turnover, cancellation/reactivation and concurrent attempts. The SQL is not a production migration; authoritative schema reconciliation and deployed verification remain required. |
| Module workflows and communication | **Contracts catalogued; execution incomplete** | Every registered module has workflow lifecycle contracts, permission requirements and cross-module event contracts. The event router creates permission-checked idempotent dispatch plans; persisted workflow instances, consumer inboxes and event-specific handlers remain outstanding. |\n| Module-specific UI | In progress | Dedicated route-backed workspaces exist. Many records and actions are browser-local development fixtures, not authoritative business transactions. |
| Housekeeping persistence | API/service foundation present; release blocked | Tenant-scoped task API and lifecycle controls exist. A reviewed/versioned production migration, deployed DB verification and live end-to-end tests are still required. |
| Accessibility | Not assessed | Complete keyboard, screen-reader, contrast, reduced-motion and WCAG 2.2 AA audit. |
| Offline POS | Not implemented | Static-asset/offline shell foundation only. No durable, conflict-safe business-write queue or replay protocol. |
| Integrations and payments | Not implemented | Provider adapters, signed webhooks, idempotency, settlement and failure/reconciliation tests remain. |
| Observability | Not verified | Production logs, metrics, traces, alert routing and incident runbooks need evidence. |
| Backup and restore | Not verified | Prove encrypted backup, retention and isolated restore of the authoritative deployment database and object storage. |
| Security assurance | Partial | Targeted code review and CI security tests exist. Threat-model completion, dependency/security scanning, independent review and penetration testing remain. |
| Performance and scale | Not assessed | Define representative workloads; measure query plans, p95 latency, throughput and resource limits. |
| Documentation and operations | In progress | Update runbooks and environment-specific deployment, migration, recovery and support procedures as features become operational. |

## Release rules

1. A green CI run proves only the checks executed by that workflow; it does not prove production configuration, data migration, live authentication or operational readiness.
2. Never apply `prisma/diagnostics/*.sql` directly to a production database. These files are candidates for disposable CI verification, not release migrations.
3. Do not generate or apply a baseline migration until the authoritative database, existing schema, migration history, ownership and backup/restore state are verified.
4. Never enable tenant RLS without verifying the actual application database role, transaction-local identity/tenant context, all query paths and cross-tenant negative tests.
5. Never present browser-local fixture records, previews or calculated development totals as live business records, payments, tax invoices or confirmed transactions.
6. Mark a gate Verified only when repeatable evidence is attached for the exact release candidate.
7. No production-readiness claim is permitted while critical security, data-integrity, migration, recovery or financial controls remain open.
