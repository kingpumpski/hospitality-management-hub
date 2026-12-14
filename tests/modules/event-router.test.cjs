/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const router = require("../../.platform-contract-build/modules/event-router.js");
const registry = require("../../.platform-contract-build/modules/registry.js");

const event = {
  eventId: "evt-reservation-1",
  type: "reservation.confirmed",
  schemaVersion: 1,
  organizationId: "org-1",
  propertyId: "property-1",
  correlationId: "corr-1",
  idempotencyKey: "reservation:res-1:confirmed:v1",
  occurredAt: "2026-12-14T10:00:00.000Z",
  payload: { reservationId: "res-1", roomId: "room-1", arrivalDate: "2026-12-20", departureDate: "2026-12-22" },
};
const enabled = registry.resolveModuleDependencies(["hotel-pms", "front-desk", "housekeeping", "communications", "analytics"]);

test("event router creates idempotent deliveries only for enabled consumers", () => {
  const plan = router.resolveEventDispatchPlan(event, enabled, ["hotel.reservation.create"]);
  assert.equal(plan.valid, true);
  if (!plan.valid) return;
  assert.deepEqual(plan.deliveries.map(x => x.consumer), ["front-desk", "housekeeping", "crm", "communications", "analytics"]);
  assert.ok(plan.deliveries.every(x => x.dedupeKey.startsWith("reservation:res-1:confirmed:v1:")));
  assert.ok(plan.deliveries.every(x => x.causationId === event.eventId));
  assert.ok(plan.deliveries.every(x => x.organizationId === event.organizationId && x.propertyId === event.propertyId));
  assert.ok(plan.deliveries.every(x => x.eventId === event.eventId && x.correlationId === event.correlationId));
});

test("event router denies an unauthorized publisher and a disabled owner", () => {
  assert.deepEqual(router.resolveEventDispatchPlan(event, enabled, ["hotel.reservation.view"]), {
    valid: false, reason: "publisher_not_authorized",
  });
  const onlyPms = registry.resolveModuleDependencies(["hotel-pms"]);
  const disabledOwner = router.resolveEventDispatchPlan(
    { ...event, type: "pos.order.placed", payload: { orderId: "order-1", orderType: "DINE_IN", currency: "GHS" } },
    onlyPms,
    ["pos.order.create"],
  );
  assert.equal(disabledOwner.valid, false);
  if (!disabledOwner.valid) assert.equal(disabledOwner.reason, "owner_module_disabled");
});

test("event router rejects enabled module sets with missing dependencies", () => {
  const result = router.resolveEventDispatchPlan(event, ["hotel-pms"], ["hotel.reservation.create"]);
  assert.equal(result.valid, false);
  if (!result.valid) assert.equal(result.reason, "invalid_module_activation");
});

test("internal workflow events require the dedicated workflow-engine permission", () => {
  const engineEvent = {
    eventId: "evt-workflow-1", type: "workflow.execution.started", schemaVersion: 1,
    organizationId: "org-1", correlationId: "corr-2", idempotencyKey: "wf-1:started",
    occurredAt: "2026-12-14T10:00:00.000Z",
    payload: { workflowInstanceId: "instance-1", workflowDefinitionId: "definition-1", moduleKey: "housekeeping" },
  };
  const modules = registry.resolveModuleDependencies(["housekeeping", "workflow"]);
  const denied = router.resolveEventDispatchPlan(engineEvent, modules, ["workflow.definition.manage"]);
  assert.equal(denied.valid, false);
  if (!denied.valid) assert.equal(denied.reason, "publisher_not_authorized");
  const allowed = router.resolveEventDispatchPlan(engineEvent, modules, ["workflow.execution.emit"]);
  assert.equal(allowed.valid, true);
});
