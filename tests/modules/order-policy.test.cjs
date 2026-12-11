/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const policy = require("../../.commerce-build/modules/commerce/order-policy.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { money } = require("../../.commerce-build/modules/commerce/money.js");

const lines = [
  { itemId: "meal", description: "Meal", quantityMilli: 2000, unitPrice: money(1000, "GHS"), discountBasisPoints: 500 },
  { itemId: "drink", description: "Drink", quantityMilli: 1000, unitPrice: money(500, "GHS") },
];

test("order lifecycle permits only explicit forward transitions", () => {
  assert.equal(policy.canTransitionOrder("DRAFT", "OPEN"), true);
  assert.equal(policy.canTransitionOrder("OPEN", "SENT_TO_KITCHEN"), true);
  assert.equal(policy.canTransitionOrder("PARTIALLY_FULFILLED", "CANCELLED"), false);
  assert.equal(policy.canTransitionOrder("SENT_TO_KITCHEN", "CANCELLED"), false);
  assert.equal(policy.canTransitionOrder("CLOSED", "OPEN"), false);
  assert.deepEqual(policy.getAllowedOrderTransitions("CANCELLED"), []);
});

test("order validation rejects empty, invalid quantity and mixed-currency lines", () => {
  assert.ok(policy.validateOrderLines([]).length);
  assert.ok(policy.validateOrderLines([{ ...lines[0], quantityMilli: 0 }]).length);
  assert.ok(policy.validateOrderLines([{ ...lines[0], quantityMilli: 1.5 }]).length);
  assert.ok(policy.validateOrderLines([lines[0], { ...lines[1], unitPrice: money(100, "USD") }]).some((error) => /same currency/.test(error)));
});

test("order totals calculate subtotal, line discounts, tax and total in minor units", () => {
  const totals = policy.calculateOrderTotals(lines, 1500);
  assert.equal(totals.subtotal.amountMinor, 2500);
  assert.equal(totals.discount.amountMinor, 100);
  assert.equal(totals.tax.amountMinor, 360);
  assert.equal(totals.total.amountMinor, 2760);
  assert.equal(totals.total.currency, "GHS");
});

test("fractional quantities are supported with explicit thousandth-unit rounding", () => {
  const totals = policy.calculateOrderTotals([{ ...lines[0], quantityMilli: 1250, unitPrice: money(101, "GHS"), discountBasisPoints: 0 }], 0);
  assert.equal(totals.subtotal.amountMinor, 126);
});

test("order totals reject invalid tax and unsafe arithmetic", () => {
  assert.throws(() => policy.calculateOrderTotals(lines, 10001), /Tax rate/);
  assert.throws(() => policy.calculateOrderTotals([{ ...lines[0], quantityMilli: Number.MAX_SAFE_INTEGER }], 0), /safe integer/);
});
