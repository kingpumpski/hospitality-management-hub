/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const policy = require("../../.commerce-build/modules/commerce/catalog-policy.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { money } = require("../../.commerce-build/modules/commerce/money.js");

test("SKU normalization is stable and catalog validation requires core fields", () => {
  assert.equal(policy.normalizeSku("  food item 01 "), "FOOD-ITEM-01");
  assert.deepEqual(policy.validateCatalogItem({ sku: " ", name: "", kind: "PRODUCT", unit: "", active: true }).length, 3);
  assert.deepEqual(policy.validateCatalogItem({ sku: "meal-1", name: "Meal", kind: "PRODUCT", unit: "portion", active: true }), []);
});

test("catalog collection rejects duplicate normalized SKUs", () => {
  const item = { sku: " meal 01 ", name: "Meal", kind: "PRODUCT", unit: "portion", active: true };
  assert.deepEqual(policy.validateCatalogCollection([item]), []);
  assert.deepEqual(policy.validateCatalogCollection([item, { ...item, sku: "MEAL-01" }]), ["Duplicate catalog SKU: MEAL-01."]);
});

test("price periods reject invalid dates, negative prices and overlapping effective windows", () => {
  const base = { itemId: "meal-1", amount: money(1200, "GHS") };
  assert.equal(policy.validateCatalogPrices([
    { ...base, validFrom: "2026-01-01T00:00:00Z", validUntil: "2026-02-01T00:00:00Z" },
    { ...base, amount: money(1300, "GHS"), validFrom: "2026-02-01T00:00:00Z" },
  ]).length, 0);
  assert.ok(policy.validateCatalogPrices([
    { ...base, validFrom: "2026-01-01T00:00:00Z", validUntil: "2026-03-01T00:00:00Z" },
    { ...base, validFrom: "2026-02-01T00:00:00Z" },
  ]).some((error) => /overlap/.test(error)));
  assert.ok(policy.validateCatalogPrices([{ ...base, amount: money(-1, "GHS"), validFrom: "invalid" }]).length >= 2);
  assert.ok(policy.validateCatalogPrices([{ ...base, validFrom: "2026-01-01T00:00:00" }]).some((error) => /invalid effective period/.test(error)));
});
