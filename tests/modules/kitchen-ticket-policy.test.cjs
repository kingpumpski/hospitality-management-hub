/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const policy = require("../../.restaurant-build/modules/restaurant-operations/kitchen-ticket-policy.js");
const ticket = () => ({
  id: "ticket-1", orderId: "order-1", propertyId: "property-1", outletId: "outlet-1",
  stationId: "grill", status: "NEW", createdAt: "2026-12-11T10:00:00Z",
  lines: [{ orderLineId: "line-1", itemId: "meal-1", description: "Grilled meal", quantityMilli: 1000 }],
});

test("validates kitchen ticket and enforces its lifecycle", () => {
  assert.deepEqual(policy.validateKitchenTicket(ticket()), []);
  const accepted = policy.transitionKitchenTicket(ticket(), "ACCEPTED");
  const started = policy.transitionKitchenTicket(accepted, "IN_PROGRESS");
  const ready = policy.transitionKitchenTicket(started, "READY");
  const served = policy.transitionKitchenTicket(ready, "SERVED");
  assert.equal(served.status, "SERVED");
});

test("rejects invalid and duplicate order lines", () => {
  const invalid = { ...ticket(), lines: [
    { orderLineId: "line-1", itemId: "meal-1", description: "Meal", quantityMilli: 0 },
    { orderLineId: "line-1", itemId: "meal-2", description: "Meal 2", quantityMilli: 1000 },
  ] };
  const errors = policy.validateKitchenTicket(invalid);
  assert.ok(errors.some((e) => e.includes("duplicate")));
  assert.ok(errors.some((e) => e.includes("positive")));
});

test("blocks ordinary cancellation after kitchen acceptance", () => {
  assert.equal(policy.requiresKitchenCancellationException("NEW"), false);
  assert.equal(policy.requiresKitchenCancellationException("ACCEPTED"), true);
  assert.equal(policy.requiresKitchenCancellationException("IN_PROGRESS"), true);
  assert.equal(policy.requiresKitchenCancellationException("READY"), true);
  assert.throws(() => policy.transitionKitchenTicket(
    { ...ticket(), status: "ACCEPTED" }, "CANCELLED",
  ), /not permitted/);
});

test("rejects invalid transitions from terminal states", () => {
  assert.equal(policy.canTransitionKitchenTicket("SERVED", "READY"), false);
  assert.deepEqual(policy.getAllowedKitchenTicketTransitions("CANCELLED"), []);
});
