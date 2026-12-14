/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const policy = require("../../.inventory-build/modules/inventory/stock-policy.js");

test("stock movement requires a valid item, location, reference and positive quantity", () => {
  assert.deepEqual(policy.validateStockMovement({
    itemId: "item-1", locationId: "store-1", kind: "RECEIPT", quantityMilli: 3000, reference: "GRN-1",
  }), []);
  assert.ok(policy.validateStockMovement({
    itemId: "", locationId: "", kind: "ISSUE", quantityMilli: 0, reference: "",
  }).length >= 4);
});

test("movement kinds produce deterministic signed thousandth-unit deltas", () => {
  assert.equal(policy.signedStockDelta("RECEIPT", 5000), 5000);
  assert.equal(policy.signedStockDelta("ADJUSTMENT_IN", 5000), 5000);
  assert.equal(policy.signedStockDelta("ISSUE", 5000), -5000);
  assert.equal(policy.signedStockDelta("ADJUSTMENT_OUT", 5000), -5000);
  assert.throws(() => policy.signedStockDelta("ISSUE", -1), /positive integer/);
});

test("stock cannot go negative unless the caller explicitly allows it", () => {
  assert.equal(policy.applyStockDelta(10000, -4000), 6000);
  assert.throws(() => policy.applyStockDelta(2000, -3000), /Insufficient stock/);
  assert.equal(policy.applyStockDelta(2000, -3000, true), -1000);
});

test("stock transfers preserve total quantity and reject insufficient source stock", () => {
  const result = policy.transferStock(10000, 2000, 4000);
  assert.deepEqual(result, { source: 6000, destination: 6000 });
  assert.equal(result.source + result.destination, 12000);
  assert.throws(() => policy.transferStock(2000, 5000, 3000), /Insufficient source stock/);
});

test("transfer rejects corrupted source or destination balances and unsafe arithmetic", () => {
  assert.throws(() => policy.transferStock(-1, 0, 1), /Source stock must be a non-negative safe integer/);
  assert.throws(() => policy.transferStock(1, -1, 1), /Destination stock must be a non-negative safe integer/);
  assert.throws(() => policy.transferStock(1, Number.MAX_SAFE_INTEGER, 1), /safe integer range/);
  assert.throws(() => policy.transferStock(1, 0, 0), /positive integer/);
});

test("movement validation safely rejects malformed runtime payloads", () => {
  assert.ok(policy.validateStockMovement({
    itemId: null, locationId: 7, kind: "UNKNOWN", quantityMilli: 1.5, reference: undefined,
  }).length >= 5);
});
