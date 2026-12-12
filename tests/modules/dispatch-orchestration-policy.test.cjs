/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const policy = require("../../.restaurant-build/modules/restaurant-operations/dispatch-orchestration-policy.js");

const order = () => ({
  id: "order-1", organizationId: "org-1", propertyId: "property-1", outletId: "outlet-1",
  lines: [
    { id: "line-1", itemId: "meal-1", quantityMilli: 1000 },
    { id: "line-2", itemId: "drink-1", quantityMilli: 2000 },
    { id: "line-3", itemId: "meal-1", quantityMilli: 500 },
  ],
});

test("partitions every order line by station with stable idempotency keys", () => {
  const plan = policy.buildKitchenDispatchPlan(order(), [
    { itemId: "meal-1", stationId: "grill" },
    { itemId: "drink-1", stationId: "bar" },
  ]);
  assert.deepEqual(plan.map((ticket) => ticket.stationId), ["bar", "grill"]);
  assert.equal(plan.reduce((count, ticket) => count + ticket.lines.length, 0), 3);
  assert.equal(plan[1].lines.length, 2);
  assert.equal(plan[1].idempotencyKey, "kitchen-dispatch:org-1:order-1:grill");
  assert.ok(Object.isFrozen(plan));
});

test("rejects missing, duplicate and extraneous station routes", () => {
  assert.throws(() => policy.buildKitchenDispatchPlan(order(), [{ itemId: "meal-1", stationId: "grill" }]), /no kitchen station route/);
  assert.throws(() => policy.buildKitchenDispatchPlan(order(), [
    { itemId: "meal-1", stationId: "grill" }, { itemId: "meal-1", stationId: "oven" },
    { itemId: "drink-1", stationId: "bar" },
  ]), /more than one/);
  assert.throws(() => policy.buildKitchenDispatchPlan(order(), [
    { itemId: "meal-1", stationId: "grill" }, { itemId: "drink-1", stationId: "bar" },
    { itemId: "unused", stationId: "cold" },
  ]), /not present on this order/);
});

test("rejects duplicate line IDs, invalid quantities and incomplete tenant scope", () => {
  const invalid = order();
  invalid.lines = [...invalid.lines, { id: "line-1", itemId: "meal-1", quantityMilli: 0 }];
  assert.throws(() => policy.buildKitchenDispatchPlan(invalid, [
    { itemId: "meal-1", stationId: "grill" }, { itemId: "drink-1", stationId: "bar" },
  ]), /duplicate line identifier/);
  assert.throws(() => policy.buildKitchenDispatchPlan({ ...order(), propertyId: "" }, [
    { itemId: "meal-1", stationId: "grill" }, { itemId: "drink-1", stationId: "bar" },
  ]), /property/);
});

test("derives order progress across every station ticket", () => {
  assert.equal(policy.deriveDispatchProgress([]), "NOT_DISPATCHED");
  assert.equal(policy.deriveDispatchProgress([{ status: "NEW" }, { status: "ACCEPTED" }]), "IN_PREPARATION");
  assert.equal(policy.deriveDispatchProgress([{ status: "READY" }, { status: "IN_PROGRESS" }]), "PARTIALLY_FULFILLED");
  assert.equal(policy.deriveDispatchProgress([{ status: "SERVED" }, { status: "READY" }]), "PARTIALLY_FULFILLED");
  assert.equal(policy.deriveDispatchProgress([{ status: "SERVED" }, { status: "SERVED" }]), "FULFILLED");
  assert.equal(policy.deriveDispatchProgress([{ status: "CANCELLED" }, { status: "CANCELLED" }]), "CANCELLED");
});
