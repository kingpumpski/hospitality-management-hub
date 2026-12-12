# Housekeeping task API contract

The routes below are implemented in the housekeeping task workflow branch. They are not available in a deployed environment until the schema change, migration and deployment are approved and released.

## Authentication and tenant scope

Every route requires a verified Supabase identity and active GHOP organization/property membership. The optional `tenantId` query parameter selects among memberships; it is not proof of access. Property membership and the required permission are checked on the server for every operation.

## List tasks

`GET /api/v1/properties/{propertyId}/housekeeping/tasks?limit=50&status=PENDING&cursor={taskId}`

Required permission: `housekeeping.tasks.view`.

The response is property-scoped and paginated. It returns task status, priority, room label, timestamps, assigned identity reference and optimistic version. It does not return guest data or creator contact details. It also returns a `roomReadiness` projection for rooms represented on the current page. Readiness is derived from all persisted tasks for each such room, not only the current page or status filter. The projection preserves `OUT_OF_SERVICE`, treats any pending/assigned/blocked/rework task as `DIRTY`, then derives `IN_PROGRESS`, `INSPECTION` or `CLEAN` as appropriate. It is read-only and does not mutate `Room.status`.

## Create a room task

`POST /api/v1/properties/{propertyId}/housekeeping/tasks`

Required permission: `housekeeping.tasks.create`.

Required header: `Idempotency-Key` (unique per logical request).

Example body:

```json
{
  "roomId": "room-id",
  "taskType": "ROOM_TURNOVER",
  "priority": "NORMAL"
}
```

The room must belong to the selected property. The server supplies the organization and creator identity from trusted context; clients cannot choose either value. New tasks begin in `PENDING`.

## Transition a task

`PATCH /api/v1/properties/{propertyId}/housekeeping/tasks/{taskId}`

Required header: `Idempotency-Key`.

Example assignment:

```json
{
  "nextStatus": "ASSIGNED",
  "expectedVersion": 0,
  "assignedToIdentityId": "active-property-member-identity-id"
}
```

Example completion:

```json
{
  "nextStatus": "COMPLETED",
  "expectedVersion": 2
}
```

Example inspection failure:

```json
{
  "nextStatus": "REWORK_REQUIRED",
  "expectedVersion": 3,
  "reason": "Inspection criteria not met"
}
```

Every transition must provide the current `expectedVersion`; stale updates return HTTP 409. The transition, audit event and outbox event commit in one database transaction. A reused idempotency key returns HTTP 409; clients should refresh state before retrying.

## Permission and actor rules

| Operation | Permission | Actor rule |
|---|---|---|
| List | `housekeeping.tasks.view` | Authorized property member |
| Create | `housekeeping.tasks.create` | Authorized property member |
| Assign / reassign / cancel | `housekeeping.tasks.assign` | Supervisor permission; assignee must be an active member of the same property |
| Start / block / complete | `housekeeping.tasks.execute` | Only the assigned identity |
| Inspect / request rework | `housekeeping.tasks.inspect` | Independent inspector; cannot be the completing identity |

Allowed lifecycle:

`PENDING → ASSIGNED → IN_PROGRESS → COMPLETED → INSPECTED`

Exception paths:

- `PENDING` or `ASSIGNED` may be cancelled by an authorized supervisor.
- `ASSIGNED` or `IN_PROGRESS` may become `BLOCKED` with a reason.
- `BLOCKED` returns to `ASSIGNED` after supervisor reassignment.
- `COMPLETED` may become `REWORK_REQUIRED` after independent inspection; rework returns to `ASSIGNED`.

Terminal states are `INSPECTED` and `CANCELLED`.

## Error contract

- `401 authentication_required`: no verified session.
- `403 access_denied`: tenant/property membership or permission missing.
- `404 housekeeping_task_not_found`: task is not in the selected property and tenant.
- `409 housekeeping_task_conflict`: stale version or reused idempotency key.
- `400 invalid_housekeeping_task`: invalid input or lifecycle transition.
- `503 service_unavailable`: unexpected service/database failure.

## Remaining release work

The browser task console supports task creation, refresh, assignment, execution, blocking, completion, independent inspection and rework. It displays the read-only room-readiness projection returned by the list API. Assignee labels remain non-identifying member references until an approved staff-directory projection is connected. Checklist templates, push/SMS/email task notifications, linen/laundry flows and automatic room-status synchronization remain outstanding. The Prisma model and candidate RLS policy require the verified database baseline, reviewed migration and deployment before use against a real database.
