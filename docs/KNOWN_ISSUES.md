# Known Issues and Blockers

Last reviewed: 2026-12-14  
Merged integration: `2c5122427eed12543847c782ada78bde7ff981d5`

## Confirmed current limitations

1. **The platform is not production ready.** The merged work establishes stronger foundations, not a complete global hospitality operating system.
2. **Module workspaces are not authoritative transaction systems.** Several create/edit/status interactions and activity records use browser-local storage for development. They must be replaced by authenticated, tenant-scoped application services before production use.
3. **Business-domain coverage remains incomplete.** POS/front-desk policy and workspace surfaces are not complete live transaction adapters. Payments, settlement, double-entry finance, procurement, inventory movement, payroll, messaging delivery, events and other contexts still need end-to-end implementation.
4. **Database release is blocked.** The Prisma schema and disposable-PostgreSQL diagnostics are not a verified production migration history. No production migration or database change was performed by the integration merge.
5. **Tenant RLS is a candidate, not production policy.** CI exercises proposed policies against disposable PostgreSQL. Production database role provisioning, exact baseline reconciliation, service/query-path review, guest-model migration and release/rollback evidence remain required.
6. **Authentication is code-configured but not live-verified.** Supabase SSR session refresh and verified-claims identity mapping exist. Hosted redirect URLs, recovery email delivery, SMTP, MFA policy, session lifecycle and production secrets still require project-level configuration and tests.
7. **Authorization enforcement is partial.** A 207-permission catalogue and 28 scoped role templates are now tested, but templates are not assigned automatically; property-role assignment and every API, background job, export, cache, document and realtime path still need server-side enforcement.
8. **Guest identity requires redesign before tenant-facing access.** The current global Guest model is not yet a tenant-owned/consent-governed guest identity model; candidate RLS intentionally withholds direct tenant-app access to it.
9. **Reservation concurrency has a CI candidate, not a production release.** PR #53 merged a PostgreSQL exclusion-constraint candidate and disposable-DB tests for overlaps and concurrent writes. The candidate SQL must not be applied to production before schema/baseline reconciliation and release review.
10. **Housekeeping persistence is not released to a production database.** API/service lifecycle and concurrency controls exist, but a reviewed migration, production role/RLS verification and deployed end-to-end tests remain outstanding.
11. **Offline behavior is limited.** The shell/static-asset foundation does not queue or replay business writes and must not imply offline POS transaction safety.
12. **Persisted cross-module execution is incomplete.** Workflow contracts and event routing are catalogued, but database-backed workflow instances, consumer inbox/deduplication, event-specific delivery handlers and live messaging providers remain to be built.\n13. **Accessibility, performance, observability, disaster recovery and independent security assurance remain unverified.**

## Verified engineering evidence

- PR #51 consolidated the module workflow, housekeeping, workspace shell, sign-in and operational workspace workstreams and was squash-merged to `main`.
- The exact merged head passed the repository quality workflow, including disposable PostgreSQL role-assignment, tenant-RLS and outbox isolation tests, module policy tests, TypeScript, lint and production build.
- Housekeeping task updates require an explicit safe integer `expectedVersion` and use version-conditional persistence to reject stale writes.
- Database tenant and identity transaction context helpers clear the mutually exclusive context before setting the verified context.
- PR #53 passed the disposable PostgreSQL reservation overlap tests and was merged as `2c5122427eed12543847c782ada78bde7ff981d5`.\n- The all-module workflow/permission/event contract work is under review in PR #54; its CI result must be checked before merge.\n- These tests and targeted reviews do not establish live production configuration or a completed independent security audit.

## Unverified deployment facts

- Which PostgreSQL database is authoritative for each environment and whether it contains legacy data.
- Whether any deploy environment has a valid and correctly scoped `DATABASE_URL`.
- Whether the Supabase project has the required Auth settings and secrets configured.
- Whether production database roles, grants, RLS policies, backup schedules and object-storage retention match the intended architecture.
- Whether deployed runtime, browser and accessibility behavior matches CI assumptions.

## Blocker policy

- Do not run destructive schema resets or rewrite migration history.
- Do not apply candidate diagnostic SQL to a user or production database.
- Before database baseline work, identify the authoritative database, schema/migration history, data owners and a verified restorable backup.
- Never trust client-supplied tenant, organization or property identifiers as authorization evidence.
- Do not represent local drafts, previews, demo data or development totals as live transactions.
