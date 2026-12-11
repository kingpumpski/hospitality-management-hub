/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const money = require("../../.commerce-build/modules/commerce/money.js");

test("money stores integer minor units and validates currency codes", () => {
  assert.deepEqual(money.money(1234, "GHS"), { amountMinor: 1234, currency: "GHS" });
  assert.throws(() => money.money(1.2, "GHS"), /safe integer/);
  assert.throws(() => money.money(1, "US"), /three-letter/);
});

test("decimal conversion avoids floating point and enforces currency precision", () => {
  assert.equal(money.decimalToMinorUnits("12.34", 2), 1234);
  assert.equal(money.decimalToMinorUnits("-0.5", 2), -50);
  assert.equal(money.decimalToMinorUnits("12", 0), 12);
  assert.throws(() => money.decimalToMinorUnits("1.234", 2), /fractional digits/);
  assert.throws(() => money.decimalToMinorUnits("1e3", 2), /plain decimal/);
});

test("money arithmetic rejects currency mismatch and unsafe values", () => {
  assert.equal(money.addMoney(money.money(100, "GHS"), money.money(50, "GHS")).amountMinor, 150);
  assert.equal(money.subtractMoney(money.money(100, "GHS"), money.money(150, "GHS")).amountMinor, -50);
  assert.throws(() => money.addMoney(money.money(1, "GHS"), money.money(1, "USD")), /Currency mismatch/);
  assert.throws(() => money.addMoney(money.money(Number.MAX_SAFE_INTEGER, "GHS"), money.money(1, "GHS")), /safe integer/);
});

test("basis point calculations use explicit half-up or down rounding", () => {
  assert.equal(money.percentageOfMoney(money.money(105, "GHS"), 500, "HALF_UP").amountMinor, 5);
  assert.equal(money.percentageOfMoney(money.money(105, "GHS"), 500, "DOWN").amountMinor, 5);
  assert.equal(money.percentageOfMoney(money.money(110, "GHS"), 500, "HALF_UP").amountMinor, 6);
  assert.throws(() => money.percentageOfMoney(money.money(100, "GHS"), -1), /Basis points/);
});

test("sum requires an explicit currency for an empty collection", () => {
  assert.equal(money.sumMoney([money.money(20, "GHS"), money.money(30, "GHS")]).amountMinor, 50);
  assert.equal(money.sumMoney([], "GHS").amountMinor, 0);
  assert.throws(() => money.sumMoney([]), /Currency is required/);
});
