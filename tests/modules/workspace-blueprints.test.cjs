/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { moduleRegistry } = require("../../.workspace-build/modules/registry.js");
const { getWorkspaceWorkflows, getWorkflowReadinessSummary } = require("../../.workspace-build/modules/workspace-blueprints.js");

test("every registered module has a complete operational workflow map", () => {
  for (const manifest of moduleRegistry) {
    const workflows = getWorkspaceWorkflows(manifest.key);
    assert.equal(workflows.length, 3, manifest.key + " should expose three operational sections");
    assert.equal(new Set(workflows.map((workflow) => workflow.key)).size, workflows.length, manifest.key + " workflow keys must be unique");
    for (const workflow of workflows) {
      assert.ok(workflow.title.trim(), manifest.key + " workflow title is required");
      assert.ok(workflow.purpose.trim(), manifest.key + " workflow purpose is required");
      assert.ok(["policy_ready", "foundation", "integration_pending"].includes(workflow.readiness));
    }
  }
});

test("readiness summaries reconcile to the workflow count", () => {
  for (const manifest of moduleRegistry) {
    const summary = getWorkflowReadinessSummary(manifest.key);
    assert.equal(summary.policyReady + summary.foundation + summary.integrationPending, summary.total);
    assert.equal(summary.total, getWorkspaceWorkflows(manifest.key).length);
  }
});
