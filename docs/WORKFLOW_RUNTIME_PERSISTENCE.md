# Persisted Workflow and Event Runtime Foundation

## Scope

This change adds the database model and disposable-PostgreSQL RLS candidate for executing the workflow and event contracts across all modules. It is a schema foundation only: no production migration is generated or applied, and no production data is changed.

## Persisted models

- `WorkflowDefinition`: organization-owned, versioned module workflow definition and configuration.
- `WorkflowInstance`: idempotent workflow execution tied to a module, business aggregate, optional property, definition version, correlation/causation IDs and optimistic concurrency version.
- `WorkflowTask`: actionable, approval or review task with assignee, required permission FK, due date, completion actor, maker-checker flag and optimistic concurrency version.
- `ModuleEventInbox`: per-consumer event receipt with tenant/property context, schema version, deduplication key, retry/lease state and processing timestamps.
- `Notification`: recipient-specific notification with category, source event, required deduplication key, read timestamp and optional property context.

The schema uses foreign keys for workflow definition/version, workflow instance/organization, task permission code, task/instance and identity references. Workflow definitions and instances are versioned; task and instance records are designed for lifecycle transitions rather than destructive deletion. The disposable RLS candidate adds database checks that prevent maker-checker tasks from being assigned to or completed by their own creator and require a completion actor for completed/rejected tasks.

## Database access and RLS

The candidate `prisma/diagnostics/proposed-tenant-rls.sql` is applied only in disposable PostgreSQL CI.

- Application role `ghop_app` receives tenant-isolated access to workflow definitions, instances, tasks and recipient-owned notifications.
- Notification rows are additionally restricted by `app.current_identity_id`; `setDatabaseTenantContext` clears bootstrap issuer/subject claims and can bind a trusted actor identity. Audited transactions pass the verified identity ID.
- `ghop_app` cannot read or mutate the module event inbox.
- Dedicated `ghop_worker` can claim and update outbox/inbox events across tenants. It remains a non-superuser, non-BYPASSRLS role with only the required table grants.
- Dedicated `ghop_notification_worker` can enqueue notifications only for an active organization member and a property belonging to the current organization. Its read scope is constrained to active recipients in the current tenant/property; it cannot update or delete notifications.
- Property checks are repeated in RLS for workflow instances, tasks, inbox entries and notifications.

The RLS integration test verifies cross-tenant denial, missing-context denial, notification recipient isolation, worker-only inbox access, active-member notification delivery, and rejection of unregistered task permission codes.

## Execution guarantees and remaining work

1. Workflow and event records must be written through tenant-scoped server services; never accept organization, property, actor or permission context as trusted client values.
2. Workflow transitions must use optimistic concurrency `version`, a server-side state-transition policy, permission checks, maker-checker actor separation and atomic audit/outbox writes.
3. Event consumers must insert into `ModuleEventInbox` before applying side effects, deduplicate by organization/consumer/dedupe key, and update inbox state in the same transaction as the consumer's domain mutation where possible.
4. Notification enqueue must resolve active recipients from organization membership and optional property membership; never accept arbitrary recipient IDs from the client.
5. Worker processes must use dedicated connection URLs and role grants. They must not fall back to the application database credential.
6. A verified authoritative database baseline, migration history, existing-data reconciliation, backup/restore proof and rollback plan are still required before producing or applying a production migration.

## Release boundary

- `prisma/schema.prisma` and the RLS SQL are candidates verified in disposable CI only.
- No production migration was created, pushed or applied.
- The workflow API/service layer, event-specific consumer handlers, inbox lease worker, notification delivery adapters and property-scoped role assignment remain subsequent implementation work.
