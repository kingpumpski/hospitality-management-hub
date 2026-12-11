/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { money } = require("../../.payment-build/modules/commerce/money.js");
const payment = require("../../.payment-build/modules/commerce/payment-policy.js");

const amount = (value) => money(value, "GHS");
const create = () => payment.createPayment({ id: "pay-1", orderId: "order-1", requestedAmount: amount(10000) });

test("creates a pending payment with zeroed monetary totals", () => {
  const result = create();
  assert.equal(result.status, "PENDING");
  assert.equal(result.authorizedAmount.amountMinor, 0);
  assert.deepEqual(payment.validatePaymentSnapshot(result), []);
});

test("authorizes and supports multiple captures without exceeding authorization", () => {
  const authorized = payment.authorizePayment(create(), amount(10000));
  assert.equal(payment.remainingAuthorizedAmount(authorized).amountMinor, 10000);
  const partial = payment.capturePayment(authorized, amount(4000));
  assert.equal(partial.status, "PARTIALLY_CAPTURED");
  assert.equal(payment.remainingAuthorizedAmount(partial).amountMinor, 6000);
  const captured = payment.capturePayment(partial, amount(6000));
  assert.equal(captured.status, "CAPTURED");
  assert.equal(captured.capturedAmount.amountMinor, 10000);
  assert.throws(() => payment.capturePayment(captured, amount(1)), /Only an authorized payment/);
});

test("rejects capture beyond remaining authorization and currency mismatch", () => {
  const authorized = payment.authorizePayment(create(), amount(5000));
  assert.throws(() => payment.capturePayment(authorized, amount(5001)), /exceed the remaining authorized/);
  assert.throws(() => payment.capturePayment(authorized, money(100, "USD")), /payment currency/);
});

test("refunds are bounded by captured balance and support partial then full refund", () => {
  const captured = payment.capturePayment(payment.authorizePayment(create(), amount(10000)), amount(10000));
  const partial = payment.refundPayment(captured, amount(2500));
  assert.equal(partial.status, "PARTIALLY_REFUNDED");
  assert.equal(payment.refundableAmount(partial).amountMinor, 7500);
  const refunded = payment.refundPayment(partial, amount(7500));
  assert.equal(refunded.status, "REFUNDED");
  assert.equal(refunded.refundedAmount.amountMinor, 10000);
  assert.throws(() => payment.refundPayment(refunded, amount(1)), /Only captured/);
});

test("rejects invalid state transitions and non-positive amounts", () => {
  assert.throws(() => payment.capturePayment(create(), amount(100)), /Only an authorized/);
  assert.throws(() => payment.authorizePayment(create(), amount(0)), /Authorization must be positive/);
  assert.throws(() => payment.markPaymentFailed(payment.authorizePayment(create(), amount(10000))), /cannot fail/);
});

test("supports action-required and cancellation before authorization", () => {
  const action = payment.markPaymentRequiresAction(create());
  assert.equal(action.status, "REQUIRES_ACTION");
  assert.equal(payment.authorizePayment(action, amount(10000)).status, "AUTHORIZED");
  assert.equal(payment.cancelPayment(action).status, "CANCELLED");
});

test("validates impossible snapshots", () => {
  const invalid = { ...create(), capturedAmount: amount(1) };
  assert.ok(payment.validatePaymentSnapshot(invalid).some((error) => error.includes("Captured amount cannot exceed")));
});

test("transition graph is explicit and terminal states have no outgoing transitions", () => {
  assert.equal(payment.canTransitionPayment("PENDING", "AUTHORIZED"), true);
  assert.equal(payment.canTransitionPayment("REFUNDED", "CAPTURED"), false);
  assert.deepEqual(payment.getAllowedPaymentTransitions("FAILED"), []);
});
