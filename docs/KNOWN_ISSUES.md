# Known Issues and Blockers

## Confirmed from repository inspection (2026-12-10)
1. The repository is still an MVP foundation, not yet the complete GHOP scope.
2. The 30 registered module destinations now resolve through route-backed pages, with registry-driven navigation and dependency links.
3. The root dashboard no longer uses the former local-state prototype navigation or its sample operational transactions.
4. Module pages are currently readiness/entry workspaces; their operational workflows and persistent business records are not yet implemented.
5. Shared not-found, loading and recoverable error pages are now present.
6. Versioned API foundations exist for system health, workspace catalogue, workspace metadata and tenant-protected property reads.
7. A shared Prisma client and property-scoped service layer exist, but actual database connectivity has not yet been verified in a deployed environment.
8. No authentication provider/session adapter is configured. The trusted tenant-context resolver therefore denies access by default.
9. Tenant, organization, membership, role, permission, audit and outbox persistence models are not yet present in the Prisma schema.
10. No verified migration baseline or RLS policies exist. The migration work remains blocked pending database ownership, backup and legacy-data review.
11. Guest email and staff email remain globally unique in the legacy schema; tenant-aware identity/data modeling is still required.
12. Property and guest relations still use cascading deletes in legacy operational records.
13. Reservation availability has indexes but no observed concurrency-safe overlap enforcement.
14. Payments, orders, ledger, inventory, procurement, workflow, communications delivery and other operational bounded contexts remain unimplemented.

## Not yet verified
- Whether a deploy environment supplies a valid DATABASE_URL.
- Whether the current branch builds successfully under the exact locked toolchain after the latest API/service tranche.
- Whether the PostgreSQL schema has ever been deployed or contains data.
- Whether additional workflows exist outside the inspected tracked repository tree.
- Whether the selected production identity provider should be external or hosted by the application.

## Blocker policy
Do not run destructive schema resets or rewrite existing production migration history. Before database baseline work, identify the authoritative database and whether any existing records must be preserved. Do not trust client-supplied tenant or property identifiers as authorization evidence.
