/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateRoleAssignment } = require("../../.assignment-build/security/role-assignment-policy.js");

const organizationAssignment = (overrides = {}) => ({
  roleScope: "ORGANIZATION",
  roleOrganizationId: "org-a",
  target: {
    kind: "organization",
    membershipOrganizationId: "org-a",
    membershipStatus: "ACTIVE",
    ...overrides,
  },
});

const propertyAssignment = (overrides = {}) => ({
  roleScope: "PROPERTY",
  roleOrganizationId: "org-a",
  target: {
    kind: "property",
    membershipOrganizationId: "org-a",
    membershipStatus: "ACTIVE",
    propertyMembershipStatus: "ACTIVE",
    propertyOrganizationId: "org-a",
    ...overrides,
  },
});

test("accepts an active organization role assignment within the same tenant", () => {
  assert.deepEqual(evaluateRoleAssignment(organizationAssignment()), { allowed: true });
});

test("accepts an active property role assignment when both memberships and property share tenant", () => {
  assert.deepEqual(evaluateRoleAssignment(propertyAssignment()), { allowed: true });
});

test("rejects platform roles through tenant membership targets", () => {
  assert.deepEqual(
    evaluateRoleAssignment({ ...organizationAssignment(), roleScope: "PLATFORM" }),
    { allowed: false, reason: "platform_role_requires_platform_principal" },
  );
});

test("rejects organization/property target scope mismatches", () => {
  assert.deepEqual(
    evaluateRoleAssignment({ ...organizationAssignment(), roleScope: "PROPERTY" }),
    { allowed: false, reason: "role_scope_target_mismatch" },
  );
  assert.deepEqual(
    evaluateRoleAssignment({ ...propertyAssignment(), roleScope: "ORGANIZATION" }),
    { allowed: false, reason: "role_scope_target_mismatch" },
  );
});

test("rejects inactive organization or property memberships", () => {
  assert.deepEqual(
    evaluateRoleAssignment(organizationAssignment({ membershipStatus: "SUSPENDED" })),
    { allowed: false, reason: "membership_not_active" },
  );
  assert.deepEqual(
    evaluateRoleAssignment(propertyAssignment({ propertyMembershipStatus: "REVOKED" })),
    { allowed: false, reason: "membership_not_active" },
  );
});

test("rejects missing or cross-organization role ownership", () => {
  assert.deepEqual(
    evaluateRoleAssignment({ ...organizationAssignment(), roleOrganizationId: null }),
    { allowed: false, reason: "role_organization_missing" },
  );
  assert.deepEqual(
    evaluateRoleAssignment(organizationAssignment({ membershipOrganizationId: "org-b" })),
    { allowed: false, reason: "role_organization_mismatch" },
  );
});

test("rejects a property owned by a different organization from its membership", () => {
  assert.deepEqual(
    evaluateRoleAssignment(propertyAssignment({ propertyOrganizationId: "org-b" })),
    { allowed: false, reason: "property_organization_mismatch" },
  );
});
