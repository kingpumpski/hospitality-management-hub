/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const workflows = require("../../.platform-contract-build/modules/operational-workflows.js");
const registry = require("../../.platform-contract-build/modules/registry.js");
const events = require("../../.platform-contract-build/modules/integration-contracts.js");

test("every registered module has operational workflows for every workspace blueprint", () => {
  assert.deepEqual(workflows.validateOperationalWorkflowCatalog(), []);
  for (const moduleKey of registry.moduleRegistry.map(item => item.key)) {
    const items = workflows.getOperationalWorkflows(moduleKey);
    assert.equal(items.length, 3, moduleKey);
    assert.ok(items.every(item => item.module === module.key));
  }
});

test("workflow contracts expose dependencies, permissions, lifecycle and event hooks", () => {
  for (const item of workflows.operationalWorkflows) {
    assert.ok(item.viewPermission);
    assert.ok(item.startPermission);
    assert.ok(item.executePermission);
    assert.ok(item.stages.includes("COMPLETED") || item.stages.includes("DELIVERED"));
    assert.ok(item.emittedEvents.length >= 2);
    for (const eventType of item.emittedEvents) assert.ok(events.getDomainEventContract(eventType), `${item.id} -> ${eventType}`);
    for (const dependency of item.requiredModules) {
      assert.ok(registry.getModule(dependency), `${item.id} -> ${dependency}`);
    }
  }
});

test("sensitive workflows require independent maker-checker approval", () => {
  const procurement = workflows.getOperationalWorkflows("procurement");
  const finance = workflows.getOperationalWorkflows("finance");
  assert.ok(procurement.every(item => item.requiresMakerChecker && item.approvalPermission));
  assert.ok(finance.every(item => item.requiresMakerChecker && item.approvalPermission));
  assert.notEqual(finance[0].approvalPermission, finance[0].executePermission);
});
