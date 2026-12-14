# Reconciled hospitality workstreams

This integration branch brings the independently developed module, housekeeping, workspace-shell, sign-in and local workspace-preview workstreams together against the current `main`.

## Conflict-resolution record

- The global stylesheet includes the housekeeping task-console, connectivity/offline and sign-in additions.
- The design-token stylesheet retains the module workspace/document/receipt styles and the module operational workflow-card styles.
- The module route renders the tenant-scoped operational workspace where available and labels browser-local form records as development drafts.
- The workspace shell combines the connectivity indicator and the platform toolbar.
- The quality workflow retains the current-main Supabase identity and PostgreSQL checks and includes the additional module policy tests.

## Operational boundaries

- Browser-local module records and workspace activity are not authoritative business records or real notifications.
- Front-desk and POS policies are deterministic decision helpers; they do not post live transactions.
- Offline support caches safe static assets only. It does not queue or replay business mutations.
- Housekeeping task APIs require the corresponding reviewed/versioned database migration, production role grants and release verification before deployment.
- Sign-in requires environment-specific Supabase Auth redirect, recovery-email, session and browser verification.
- The reception video source still requires actual browser playback validation; the UI includes a fallback.

## Release policy

No production database migration, production data mutation or deployment is performed by this branch. Do not enable workflows or database-backed features in production until their migration, authorization, audit, idempotency, monitoring and rollback gates have been independently reviewed and verified.
