/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const policy = require("../../.approval-build/modules/workflow/approval-policy.js");
const draft = (overrides = {}) => ({
  id: "approval-1", organizationId: "org-1", propertyId: "property-1",
  resourceType: "PURCHASE_ORDER", resourceId: "po-1", requestedBy: "maker-1",
  eligibleApproverIds: ["manager-1", "finance-1"], requiredApprovals: 2,
  status: "DRAFT", version: 0, decisions: [], ...overrides,
});
const actor = (id, overrides = {}) => ({ id, organizationId: "org-1", active: true, ...overrides });
const submitted = () => policy.submitApprovalRequest(draft(), "2026-12-11T10:00:00Z");

test("validates routing and submits an undecided draft", () => {
  assert.deepEqual(policy.validateApprovalRequest(draft()), []);
  const request = submitted();
  assert.equal(request.status, "PENDING");
  assert.equal(request.version, 1);
  assert.equal(request.submittedAt, "2026-12-11T10:00:00Z");
  assert.throws(() => policy.submitApprovalRequest(draft({ eligibleApproverIds: ["maker-1"] }), "2026-12-11T10:00:00Z"), /requester cannot be included/);
  assert.throws(() => policy.submitApprovalRequest(draft({ requiredApprovals: 3 }), "2026-12-11T10:00:00Z"), /Required approval count/);
});

test("requires distinct approvals and reaches approved only at configured quorum", () => {
  const first = policy.recordApprovalDecision(submitted(), actor("manager-1"), 1, "APPROVE", "2026-12-11T10:01:00Z");
  assert.equal(first.status, "PENDING");
  const second = policy.recordApprovalDecision(first, actor("finance-1"), 2, "APPROVE", "2026-12-11T10:02:00Z");
  assert.equal(second.status, "APPROVED");
  assert.equal(second.decisions.length, 2);
  assert.throws(() => policy.recordApprovalDecision(second, actor("manager-1"), 3, "APPROVE", "2026-12-11T10:03:00Z"), /Only pending/);
});

test("prevents self approval, unauthorized actors, inactive members and cross-tenant decisions", () => {
  const request = submitted();
  assert.throws(() => policy.recordApprovalDecision(request, actor("maker-1"), 1, "APPROVE", "2026-12-11T10:01:00Z"), /requester cannot/);
  assert.throws(() => policy.recordApprovalDecision(request, actor("stranger"), 1, "APPROVE", "2026-12-11T10:01:00Z"), /not an eligible approver/);
  assert.throws(() => policy.recordApprovalDecision(request, actor("manager-1", { active: false }), 1, "APPROVE", "2026-12-11T10:01:00Z"), /active member/);
  assert.throws(() => policy.recordApprovalDecision(request, actor("manager-1", { organizationId: "org-2" }), 1, "APPROVE", "2026-12-11T10:01:00Z"), /active member/);
});

test("rejects immediately and does not permit later decisions", () => {
  const rejected = policy.recordApprovalDecision(submitted(), actor("manager-1"), 1, "REJECT", "2026-12-11T10:01:00Z", "Missing quotation");
  assert.equal(rejected.status, "REJECTED");
  assert.throws(() => policy.recordApprovalDecision(rejected, actor("finance-1"), 2, "APPROVE", "2026-12-11T10:02:00Z"), /Only pending/);
});

test("enforces optimistic version checks and one decision per approver", () => {
  const first = policy.recordApprovalDecision(submitted(), actor("manager-1"), 1, "APPROVE", "2026-12-11T10:01:00Z");
  assert.throws(() => policy.recordApprovalDecision(first, actor("finance-1"), 1, "APPROVE", "2026-12-11T10:02:00Z"), /version conflict/);
  assert.throws(() => policy.recordApprovalDecision(first, actor("manager-1"), 2, "APPROVE", "2026-12-11T10:02:00Z"), /decide only once/);
});

test("allows only the requester to cancel an active request", () => {
  const request = submitted();
  assert.throws(() => policy.cancelApprovalRequest(request, "manager-1", 1), /Only the requester/);
  const cancelled = policy.cancelApprovalRequest(request, "maker-1", 1);
  assert.equal(cancelled.status, "CANCELLED");
  assert.equal(cancelled.version, 2);
});

test("requires explicit timezone timestamps and bounded comments", () => {
  assert.throws(() => policy.submitApprovalRequest(draft(), "2026-12-11 10:00"), /explicit timezone/);
  assert.throws(() => policy.recordApprovalDecision(submitted(), actor("manager-1"), 1, "APPROVE", "2026-12-11T10:01:00Z", "x".repeat(2001)), /2000 characters/);
});
