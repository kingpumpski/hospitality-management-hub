/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { money } = require("../../.restaurant-build/modules/commerce/money.js");
const policy = require("../../.restaurant-build/modules/restaurant-operations/service-session-policy.js");
const amount = (n) => money(n, "GHS");
const session = () => ({
  id: "session-1", organizationId: "org-1", propertyId: "property-1", outletId: "outlet-1",
  tableIds: ["table-1", "table-2"], covers: 4, openedAt: "2026-12-11T10:00:00Z", status: "OPEN",
});

test("validates a multi-table service session", () => {
  assert.deepEqual(policy.validateServiceSession(session()), []);
  const billRequested = policy.transitionServiceSession(session(), "BILL_REQUESTED");
  assert.throws(() => policy.transitionServiceSession(billRequested, "SETTLED", amount(1000), []), /outstanding/);
});

test("rejects duplicate tables and invalid session details", () => {
  const invalid = { ...session(), tableIds: ["table-1", "table-1"], covers: 0 };
  const errors = policy.validateServiceSession(invalid);
  assert.ok(errors.some((e) => e.includes("only once")));
  assert.ok(errors.some((e) => e.includes("positive")));
});

test("calculates outstanding and overpayment without mixing payment references", () => {
  const result = policy.calculateSessionPaymentBalance(amount(10000), [
    { reference: "capture-1", capturedAmount: amount(4000) },
    { reference: "capture-2", capturedAmount: amount(3000) },
  ]);
  assert.equal(result.captured.amountMinor, 7000);
  assert.equal(result.outstanding.amountMinor, 3000);
  assert.equal(result.overpayment.amountMinor, 0);
  const overpaid = policy.calculateSessionPaymentBalance(amount(1000), [
    { reference: "capture-1", capturedAmount: amount(1200) },
  ]);
  assert.equal(overpaid.overpayment.amountMinor, 200);
  assert.throws(() => policy.assertServiceSessionSettled(amount(1000), [
    { reference: "capture-1", capturedAmount: amount(1200) },
  ]), /overpayment/);
});

test("settles only when fully paid without overpayment", () => {
  const result = policy.transitionServiceSession(
    { ...session(), status: "BILL_REQUESTED" }, "SETTLED", amount(5000),
    [{ reference: "capture-1", capturedAmount: amount(5000) }],
  );
  assert.equal(result.status, "SETTLED");
  assert.throws(() => policy.transitionServiceSession(
    { ...session(), status: "BILL_REQUESTED" }, "SETTLED", amount(5000),
    [{ reference: "capture-1", capturedAmount: amount(4000) }],
  ), /outstanding/);
});

test("enforces explicit session transitions and terminal states", () => {
  assert.equal(policy.canTransitionServiceSession("OPEN", "BILL_REQUESTED"), true);
  assert.equal(policy.canTransitionServiceSession("CLOSED", "OPEN"), false);
  assert.deepEqual(policy.getAllowedServiceSessionTransitions("CANCELLED"), []);
});
