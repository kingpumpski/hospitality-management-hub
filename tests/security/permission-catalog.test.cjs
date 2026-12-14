/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const catalog = require("../../.platform-contract-build/security/permission-catalog.js");

test("permission catalogue covers every registered module permission and granular module", () => {
  assert.deepEqual(catalog.validatePermissionCatalog(), []);
  assert.equal(catalog.permissionCatalog.length >= 200, true);
  assert.equal(catalog.getPermission("property.manage").module, "property-admin");
  assert.equal(catalog.getPermissionsForModule("housekeeping").length >= 6, true);
});

test("role templates are explicit, scoped and contain only registered permissions", () => {
  assert.equal(catalog.roleTemplates.length >= 25, true);
  for (const role of catalog.roleTemplates) {
    assert.ok(role.permissionCodes.length > 0, role.key);
    assert.ok(role.permissionCodes.length <= 250, role.key);
    assert.equal(new Set(role.permissionCodes).size, role.permissionCodes.length, role.key);
    for (const code of role.permissionCodes) {
      assert.ok(catalog.getPermission(code), `${role.key} -> ${code}`);
      if (role.scope !== "PLATFORM") assert.notEqual(catalog.getPermission(code).scope, "platform");
      if (role.scope === "PROPERTY") assert.equal(catalog.getPermission(code).scope, "property");
      if (role.scope === "PLATFORM") assert.equal(catalog.getPermission(code).scope, "platform");
    }
  }
});

test("role templates cannot be instantiated by an actor who lacks any delegated permission", () => {
  const owner = catalog.getRoleTemplate("organization-owner");
  assert.ok(owner);
  assert.equal(catalog.canInstantiateRoleTemplate(owner.permissionCodes, owner.key), true);
  assert.equal(catalog.canInstantiateRoleTemplate(["property.view"], owner.key), false);
  assert.equal(catalog.canInstantiateRoleTemplate([], "platform-administrator"), false);
  const platform = catalog.getRoleTemplate("platform-administrator");
  assert.ok(platform);
  assert.equal(catalog.canInstantiateRoleTemplate(platform.permissionCodes, "platform-administrator"), false);
});

test("platform administration does not silently grant tenant business-data access", () => {
  const platform = catalog.getRoleTemplate("platform-administrator");
  assert.ok(platform);
  assert.ok(platform.permissionCodes.every(code => code.startsWith("platform.")));
  assert.ok(!platform.permissionCodes.includes("finance.ledger.view"));
  assert.ok(!platform.permissionCodes.includes("crm.guest.view"));
});

test("internal workflow event permission is not granted by human role templates", () => {
  assert.ok(catalog.getPermission("workflow.execution.emit"));
  assert.ok(catalog.roleTemplates.every(role => !role.permissionCodes.includes("workflow.execution.emit")));
});

test("security and privacy governance have dedicated organization roles", () => {
  assert.ok(catalog.getRoleTemplate("security-administrator"));
  assert.ok(catalog.getRoleTemplate("privacy-officer"));
});
