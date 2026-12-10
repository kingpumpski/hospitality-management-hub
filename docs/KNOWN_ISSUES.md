# Known Issues and Blockers

## Confirmed from repository inspection (2026-12-10)
1. The repository is an MVP, not yet the full GHOP scope.
2. The root dashboard is a single client component containing navigation, sample records, chart markup and several module views.
3. KPI, occupancy, reservation, housekeeping, restaurant and staff figures are hard-coded illustrative values.
4. Navigation is local React state rather than route-based module navigation.
5. The Settings control, notification control, profile menu, row actions, search and module add buttons do not have complete end-to-end behavior.
6. Only a small hotel/restaurant-oriented Prisma schema is present.
7. The schema has no tenant, organization hierarchy, user, role, permission, order, payment, ledger, inventory, procurement, audit or workflow models.
8. Guest email and staff email are globally unique; this is not an appropriate tenant-aware identity design.
9. Property and guest relations use cascading deletes in operational records.
10. Reservation availability has indexes but no observed concurrency-safe overlap enforcement.
11. No migration files, API routes, automated tests, CI workflows, auth implementation or environment template were visible in the inspected root/subtrees.

## Not yet verified
- Whether a deploy environment supplies DATABASE_URL or external auth configuration.
- Whether the current branch builds successfully under the exact locked toolchain.
- Whether the PostgreSQL schema has ever been deployed or contains data.
- Whether additional workflows exist outside the inspected tracked repository tree.

## Blocker policy
Do not run destructive schema resets or rewrite existing production migration history. Before database baseline work, identify the authoritative database and whether any existing records must be preserved.
