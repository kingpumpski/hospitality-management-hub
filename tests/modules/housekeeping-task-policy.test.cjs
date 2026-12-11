/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const policy = require("../../.housekeeping-task-build/modules/housekeeping/task-policy.js");
const supervisor = { id: "supervisor-1", role: "SUPERVISOR" };
const cleaner = { id: "cleaner-1", role: "ASSIGNEE" };
const inspector = { id: "inspector-1", role: "INSPECTOR" };
const task = (overrides = {}) => ({
  id: "task-1", organizationId: "org-1", propertyId: "property-1", roomId: "room-101",
  taskType: "ROOM_CLEANING", status: "PENDING", assignedTo: null,
  createdAt: "2026-12-11T08:00:00Z", dueAt: "2026-12-11T12:00:00Z", ...overrides,
});
const now = "2026-12-11T09:00:00Z";

test("validates and assigns a housekeeping task", () => {
  assert.deepEqual(policy.validateHousekeepingTask(task()), []);
  const assigned = policy.transitionHousekeepingTask(task(), "ASSIGNED", supervisor, now, { assignedTo: cleaner.id });
  assert.equal(assigned.status, "ASSIGNED");
  assert.equal(assigned.assignedTo, cleaner.id);
  assert.throws(() => policy.transitionHousekeepingTask(task(), "ASSIGNED", cleaner, now, { assignedTo: cleaner.id }), /supervisor/);
});

test("only the assigned staff member can start, block or complete work", () => {
  const assigned = policy.transitionHousekeepingTask(task(), "ASSIGNED", supervisor, now, { assignedTo: cleaner.id });
  assert.throws(() => policy.transitionHousekeepingTask(assigned, "IN_PROGRESS", { id: "other", role: "ASSIGNEE" }, now), /assigned staff/);
  const started = policy.transitionHousekeepingTask(assigned, "IN_PROGRESS", cleaner, now);
  const completed = policy.transitionHousekeepingTask(started, "COMPLETED", cleaner, "2026-12-11T10:00:00Z");
  assert.equal(completed.status, "COMPLETED");
  assert.equal(completed.completedBy, cleaner.id);
  assert.throws(() => policy.transitionHousekeepingTask(started, "BLOCKED", cleaner, now), /reason/);
});

test("supports blocked tasks and supervisor reassignment", () => {
  const assigned = policy.transitionHousekeepingTask(task(), "ASSIGNED", supervisor, now, { assignedTo: cleaner.id });
  const blocked = policy.transitionHousekeepingTask(assigned, "BLOCKED", cleaner, now, { reason: "Room access unavailable" });
  assert.equal(blocked.blockReason, "Room access unavailable");
  const reassigned = policy.transitionHousekeepingTask(blocked, "ASSIGNED", supervisor, now, { assignedTo: "cleaner-2" });
  assert.equal(reassigned.assignedTo, "cleaner-2");
  assert.equal(reassigned.blockReason, undefined);
});

test("enforces independent inspection and rework workflow", () => {
  const assigned = policy.transitionHousekeepingTask(task(), "ASSIGNED", supervisor, now, { assignedTo: cleaner.id });
  const started = policy.transitionHousekeepingTask(assigned, "IN_PROGRESS", cleaner, now);
  const completed = policy.transitionHousekeepingTask(started, "COMPLETED", cleaner, "2026-12-11T10:00:00Z");
  assert.throws(() => policy.transitionHousekeepingTask(completed, "INSPECTED", cleaner, "2026-12-11T10:30:00Z"), /different authorized/);
  const rework = policy.transitionHousekeepingTask(completed, "REWORK_REQUIRED", inspector, "2026-12-11T10:30:00Z", { reason: "Inspection checklist incomplete" });
  assert.equal(rework.status, "REWORK_REQUIRED");
  const reassigned = policy.transitionHousekeepingTask(rework, "ASSIGNED", supervisor, "2026-12-11T10:40:00Z", { assignedTo: "cleaner-2" });
  assert.equal(reassigned.completedBy, undefined);
  const restarted = policy.transitionHousekeepingTask(reassigned, "IN_PROGRESS", { id: "cleaner-2", role: "ASSIGNEE" }, "2026-12-11T10:45:00Z");
  const redone = policy.transitionHousekeepingTask(restarted, "COMPLETED", { id: "cleaner-2", role: "ASSIGNEE" }, "2026-12-11T11:00:00Z");
  assert.equal(policy.transitionHousekeepingTask(redone, "INSPECTED", inspector, "2026-12-11T11:30:00Z").status, "INSPECTED");
});

test("enforces terminal states and required state metadata", () => {
  assert.deepEqual(policy.validateHousekeepingTask(task({ status: "BLOCKED" })).filter((e) => e.includes("reason")).length, 1);
  assert.equal(policy.canTransitionHousekeepingTask("INSPECTED", "IN_PROGRESS"), false);
  assert.deepEqual(policy.getAllowedHousekeepingTaskTransitions("CANCELLED"), []);
  assert.throws(() => policy.transitionHousekeepingTask(task(), "CANCELLED", cleaner, now), /supervisor/);
});
