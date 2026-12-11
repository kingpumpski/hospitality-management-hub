/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { money } = require("../../.finance-build/modules/commerce/money.js");
const { reconcileCash } = require("../../.finance-build/modules/finance/cash-reconciliation-policy.js");
const amount = (n) => money(n, "GHS");
const base = () => ({
  currency: "GHS", openingFloat: amount(5000), cashReceipts: amount(25000),
  cashRefunds: amount(2000), cashPaidOut: amount(3000), countedCash: amount(25000),
});

test("reconciles expected cash and exact variance", () => {
  const result = reconcileCash(base(), 500);
  assert.equal(result.expectedCash.amountMinor, 25000);
  assert.equal(result.variance.amountMinor, 0);
  assert.equal(result.requiresApproval, false);
});

test("flags variances beyond the configured approval threshold", () => {
  const input = base();
  input.countedCash = amount(24000);
  const result = reconcileCash(input, 500);
  assert.equal(result.variance.amountMinor, -1000);
  assert.equal(result.requiresApproval, true);
});

test("accepts a variance equal to threshold without escalation", () => {
  const input = base();
  input.countedCash = amount(24500);
  assert.equal(reconcileCash(input, 500).requiresApproval, false);
});

test("rejects mixed currencies, negative values and negative expected cash", () => {
  const mixed = base();
  mixed.countedCash = money(25000, "USD");
  assert.throws(() => reconcileCash(mixed, 100), /same currency/);
  const negative = base();
  negative.cashRefunds = amount(-1);
  assert.throws(() => reconcileCash(negative, 100), /non-negative/);
  const impossible = base();
  impossible.cashPaidOut = amount(50000);
  assert.throws(() => reconcileCash(impossible, 100), /Expected cash cannot be negative/);
});
