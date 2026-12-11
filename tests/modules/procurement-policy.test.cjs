/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { money } = require("../../.procurement-build/modules/commerce/money.js");
const policy = require("../../.procurement-build/modules/procurement/procurement-policy.js");
const amount = (n, currency = "GHS") => money(n, currency);
const order = (overrides = {}) => ({
  id: "po-1", organizationId: "org-1", propertyId: "property-1", supplierId: "supplier-1",
  currency: "GHS", status: "DRAFT",
  lines: [
    { id: "po-line-1", itemId: "flour", quantityMilli: 2000, unitPrice: amount(100) },
    { id: "po-line-2", itemId: "sugar", quantityMilli: 1000, unitPrice: amount(250) },
  ], ...overrides,
});
const invoice = (lines, overrides = {}) => ({
  id: "invoice-1", supplierId: "supplier-1", currency: "GHS", lines, ...overrides,
});

test("validates and approves a purchase order", () => {
  assert.deepEqual(policy.validatePurchaseOrder(order()), []);
  assert.equal(policy.approvePurchaseOrder(order()).status, "APPROVED");
  assert.throws(() => policy.approvePurchaseOrder(order({ status: "CANCELLED" })), /Only a draft/);
});

test("records partial and complete receipts and prevents over-receipt", () => {
  const approved = policy.approvePurchaseOrder(order());
  const partial = policy.recordGoodsReceipt(approved, {}, [{ purchaseOrderLineId: "po-line-1", quantityMilli: 1000 }]);
  assert.equal(partial.status, "PARTIALLY_RECEIVED");
  assert.equal(partial.receivedQuantities["po-line-1"], 1000);
  const complete = policy.recordGoodsReceipt(
    { ...approved, status: partial.status }, partial.receivedQuantities,
    [{ purchaseOrderLineId: "po-line-1", quantityMilli: 1000 }, { purchaseOrderLineId: "po-line-2", quantityMilli: 1000 }],
  );
  assert.equal(complete.status, "RECEIVED");
  assert.throws(() => policy.recordGoodsReceipt(
    approved, { "po-line-1": 2000 }, [{ purchaseOrderLineId: "po-line-1", quantityMilli: 1 }],
  ), /exceeds the permitted quantity/);
});

test("applies explicit over-receipt tolerance and rejects duplicate receipt lines", () => {
  const approved = policy.approvePurchaseOrder(order({
    lines: [{ id: "po-line-1", itemId: "flour", quantityMilli: 1000, unitPrice: amount(100), overReceiptToleranceBasisPoints: 500 }],
  }));
  const accepted = policy.recordGoodsReceipt(approved, {}, [{ purchaseOrderLineId: "po-line-1", quantityMilli: 1050 }]);
  assert.equal(accepted.status, "RECEIVED");
  assert.throws(() => policy.recordGoodsReceipt(approved, {}, [
    { purchaseOrderLineId: "po-line-1", quantityMilli: 500 },
    { purchaseOrderLineId: "po-line-1", quantityMilli: 500 },
  ]), /only once/);
});

test("matches invoice against received quantities and purchase prices", () => {
  const approved = policy.approvePurchaseOrder(order());
  const received = policy.recordGoodsReceipt(approved, {}, [
    { purchaseOrderLineId: "po-line-1", quantityMilli: 1000 },
  ]);
  const matched = policy.matchSupplierInvoice(
    { ...approved, status: received.status },
    invoice([{ purchaseOrderLineId: "po-line-1", quantityMilli: 1000, unitPrice: amount(100) }]),
    received.receivedQuantities, {}, 0,
  );
  assert.equal(matched.total.amountMinor, 100);
  assert.equal(matched.matchedQuantities["po-line-1"], 1000);
  assert.throws(() => policy.matchSupplierInvoice(
    { ...approved, status: received.status },
    invoice([{ purchaseOrderLineId: "po-line-1", quantityMilli: 1001, unitPrice: amount(100) }]),
    received.receivedQuantities, {}, 0,
  ), /exceeds uninvoiced received quantity/);
});

test("supports partial invoice matching and enforces remaining uninvoiced quantity", () => {
  const approved = policy.approvePurchaseOrder(order());
  const received = policy.recordGoodsReceipt(approved, {}, [{ purchaseOrderLineId: "po-line-1", quantityMilli: 2000 }]);
  const partial = policy.matchSupplierInvoice(
    { ...approved, status: "RECEIVED" },
    invoice([{ purchaseOrderLineId: "po-line-1", quantityMilli: 500, unitPrice: amount(100) }]),
    received.receivedQuantities, {}, 0,
  );
  const rest = policy.matchSupplierInvoice(
    { ...approved, status: "RECEIVED" },
    invoice([{ purchaseOrderLineId: "po-line-1", quantityMilli: 1500, unitPrice: amount(100) }], { id: "invoice-2" }),
    received.receivedQuantities, partial.matchedQuantities, 0,
  );
  assert.equal(rest.matchedQuantities["po-line-1"], 2000);
});

test("rejects supplier, currency and unit-price mismatches outside tolerance", () => {
  const approved = policy.approvePurchaseOrder(order());
  const received = policy.recordGoodsReceipt(approved, {}, [{ purchaseOrderLineId: "po-line-1", quantityMilli: 1000 }]);
  const ready = { ...approved, status: "PARTIALLY_RECEIVED" };
  assert.throws(() => policy.matchSupplierInvoice(ready, invoice([
    { purchaseOrderLineId: "po-line-1", quantityMilli: 1000, unitPrice: amount(110) },
  ]), received.receivedQuantities, {}, 0), /price variance exceeds tolerance/);
  assert.doesNotThrow(() => policy.matchSupplierInvoice(ready, invoice([
    { purchaseOrderLineId: "po-line-1", quantityMilli: 1000, unitPrice: amount(101) },
  ]), received.receivedQuantities, {}, 100));
  assert.throws(() => policy.matchSupplierInvoice(ready, invoice([], { supplierId: "other" }), {}, {}, 0), /same supplier/);
  assert.throws(() => policy.matchSupplierInvoice(ready, invoice([], { currency: "USD" }), {}, {}, 0), /currencies must match/);
});

test("rejects receiving against draft or cancelled purchase orders", () => {
  assert.throws(() => policy.recordGoodsReceipt(order(), {}, [
    { purchaseOrderLineId: "po-line-1", quantityMilli: 1000 },
  ]), /approved/);
});
