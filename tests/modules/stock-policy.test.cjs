/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const policy = require("../../.inventory-build/modules/inventory/stock-policy.js");

test("stock movement requires a valid item, location, reference and positive quantity", () => {
  assert.deepEqual(policy.validateStockMovement({
    itemId: "item-1", locationId: "store-1", kind: "RECEIPT", quantity: 3, reference: "GRN-1",
  }), []);
  assert.ok(policy.validateStockMovement({
    itemId: "", locationId: "", kind: "ISSUE", quantity: 0, reference: "",
  }).length >= 4);
});

test("movement kinds produce deterministic signed quantity deltas", () => {
  assert.equal(policy.signedStockDelta("RECEIPT", 5), 5);
  assert.equal(policy.signedStockDelta("ADJUSTMENT_IN", 5), 5);
  assert.equal(policy.signedStockDelta("ISSUE", 5), -5);
  assert.equal(policy.signedStockDelta("ADJUSTMENT_OUT", 5), -5);
  assert.throws(() => policy.signedStockDelta("ISSUE", -1), /positive integer/);
});

test("stock cannot go negative unless the caller explicitly allows it", () => {
  assert.equal(policy.applyStockDelta(10, -4), 6);
  assert.throws(() => policy.applyStockDelta(2, -3), /Insufficient stock/);
  assert.equal(policy.applyStockDelta(2, -3, true), -1);
});

test("stock transfers preserve total quantity and reject insufficient source stock", () => {
  const result = policy.transferStock(10, 2, 4);
  assert.deepEqual(result, { source: 6, destination: 6 });
  assert.equal(result.source + result.destination, 12);
  assert.throws(() => policy.transferStock(2, 5, 3), /Insufficient source stock/);
});
