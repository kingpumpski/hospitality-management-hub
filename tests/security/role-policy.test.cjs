/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  isValidOrganizationRoleKey,
  canDelegatePermissions,
} = require("../../.rbac-build/security/role-policy.js");

test("organization role keys use a stable lowercase slug format", () => {
  assert.equal(isValidOrganizationRoleKey("front-desk-supervisor"), true);
  assert.equal(isValidOrganizationRoleKey("A-role"), false);
  assert.equal(isValidOrganizationRoleKey("x"), false);
  assert.equal(isValidOrganizationRoleKey("role with spaces"), false);
});

test("role managers can delegate only permissions they already hold", () => {
  assert.equal(canDelegatePermissions(["property.view", "property.create"], ["property.view"]), true);
  assert.equal(canDelegatePermissions(["property.view"], ["property.view", "finance.post"]), false);
  assert.equal(canDelegatePermissions([], ["property.view"]), false);
  assert.equal(canDelegatePermissions(["property.view"], []), false);
});
