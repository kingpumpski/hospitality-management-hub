/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { authorize } = require("../../.security-build/security/access-control.js");

const context = {
  subjectId: "user-1",
  tenantId: "tenant-a",
  propertyIds: ["property-1"],
  permissions: ["reservation.read", "reservation.create"],
};

test("allows a permission within the verified tenant and property scope", () => {
  assert.deepEqual(authorize(context, {
    permission: "reservation.read",
    tenantId: "tenant-a",
    propertyId: "property-1",
  }), { allowed: true });
});

test("denies unauthenticated contexts", () => {
  assert.deepEqual(authorize({ ...context, subjectId: null }, {
    permission: "reservation.read", tenantId: "tenant-a",
  }), { allowed: false, reason: "unauthenticated" });
});

test("denies missing tenant context and cross-tenant access", () => {
  assert.deepEqual(authorize({ ...context, tenantId: null }, {
    permission: "reservation.read", tenantId: "tenant-a",
  }), { allowed: false, reason: "tenant_context_missing" });
  assert.deepEqual(authorize(context, {
    permission: "reservation.read", tenantId: "tenant-b",
  }), { allowed: false, reason: "tenant_scope_mismatch" });
});

test("denies properties outside the subject's membership scope", () => {
  assert.deepEqual(authorize(context, {
    permission: "reservation.read", tenantId: "tenant-a", propertyId: "property-2",
  }), { allowed: false, reason: "property_scope_mismatch" });
});

test("denies permissions not explicitly granted", () => {
  assert.deepEqual(authorize(context, {
    permission: "reservation.delete", tenantId: "tenant-a",
  }), { allowed: false, reason: "permission_missing" });
});
