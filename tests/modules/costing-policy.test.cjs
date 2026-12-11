/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { money } = require("../../.costing-build/modules/commerce/money.js");
const policy = require("../../.costing-build/modules/inventory/costing-policy.js");
const amount = (n, currency = "GHS") => money(n, currency);

test("extends stock costs with integer minor-unit half-up rounding", () => {
  assert.equal(policy.extendStockCost(1500, 101), 152);
  assert.equal(policy.extendStockCost(1000, 101), 101);
  assert.equal(policy.calculateInventoryValue(2500, 200, "GHS").amountMinor, 500);
  assert.equal(policy.calculateInventoryValue(0, 200, "GHS").amountMinor, 0);
  assert.throws(() => policy.extendStockCost(0, 100), /positive/);
  assert.throws(() => policy.extendStockCost(1000, -1), /non-negative/);
});

test("computes moving weighted-average cost without floating-point arithmetic", () => {
  assert.equal(policy.weightedAverageUnitCost({
    existingQuantityMilli: 1000, existingUnitCostMinor: 100,
    receiptQuantityMilli: 1000, receiptUnitCostMinor: 200,
  }), 150);
  assert.equal(policy.weightedAverageUnitCost({
    existingQuantityMilli: 0, existingUnitCostMinor: 0,
    receiptQuantityMilli: 1000, receiptUnitCostMinor: 257,
  }), 257);
  assert.throws(() => policy.weightedAverageUnitCost({
    existingQuantityMilli: 1000, existingUnitCostMinor: 100,
    receiptQuantityMilli: 0, receiptUnitCostMinor: 200,
  }), /positive/);
});

test("consumes FIFO layers in deterministic oldest-first order", () => {
  const layers = [
    { id: "later", quantityMilli: 1000, unitCost: amount(200), receivedAt: "2026-12-02T10:00:00Z" },
    { id: "older", quantityMilli: 1500, unitCost: amount(100), receivedAt: "2026-12-01T10:00:00Z" },
  ];
  const result = policy.consumeFifoLayers(layers, 2000);
  assert.deepEqual(result.consumed.map((x) => [x.layerId, x.quantityMilli]), [["older", 1500], ["later", 500]]);
  assert.equal(result.cost.amountMinor, 250);
  assert.equal(result.remainingLayers.length, 1);
  assert.equal(result.remainingLayers[0].quantityMilli, 500);
  assert.equal(layers[0].quantityMilli, 1000, "input layers are immutable");
});

test("rejects insufficient, mixed-currency and malformed FIFO layers", () => {
  const layers = [{ id: "a", quantityMilli: 100, unitCost: amount(10), receivedAt: "2026-12-01T00:00:00Z" }];
  assert.throws(() => policy.consumeFifoLayers(layers, 101), /Insufficient/);
  assert.throws(() => policy.consumeFifoLayers([
    ...layers, { id: "b", quantityMilli: 100, unitCost: amount(10, "USD"), receivedAt: "2026-12-02T00:00:00Z" },
  ], 100), /one currency/);
  assert.throws(() => policy.consumeFifoLayers([
    { ...layers[0], receivedAt: "2026-12-01T00:00:00" },
  ], 100), /explicit timezone/);
});

test("calculates recipe batch and per-output-unit costs", () => {
  const result = policy.calculateRecipeCost([
    { ingredientId: "flour", quantityMilli: 2000, unitCost: amount(100) },
    { ingredientId: "sugar", quantityMilli: 500, unitCost: amount(200) },
  ], 2500);
  assert.equal(result.batchCost.amountMinor, 300);
  assert.equal(result.costPerOutputUnit.amountMinor, 120);
  assert.equal(result.outputQuantityMilli, 2500);
});

test("rejects invalid recipe yield, empty ingredients and mixed currencies", () => {
  assert.throws(() => policy.calculateRecipeCost([], 1000), /at least one ingredient/);
  assert.throws(() => policy.calculateRecipeCost([{ ingredientId: "x", quantityMilli: 1000, unitCost: amount(10) }], 0), /positive/);
  assert.throws(() => policy.calculateRecipeCost([
    { ingredientId: "x", quantityMilli: 1000, unitCost: amount(10) },
    { ingredientId: "y", quantityMilli: 1000, unitCost: amount(10, "USD") },
  ], 1000), /same currency/);
});
