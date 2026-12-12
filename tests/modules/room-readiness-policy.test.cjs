/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { deriveRoomReadiness } = require("../../.housekeeping-readiness-build/modules/housekeeping/room-readiness-policy.js");

test("preserves out-of-service and existing status when no actionable task exists", () => {
  assert.equal(deriveRoomReadiness("OUT_OF_SERVICE", ["IN_PROGRESS"]), "OUT_OF_SERVICE");
  assert.equal(deriveRoomReadiness("DIRTY", []), "DIRTY");
  assert.equal(deriveRoomReadiness("CLEAN", ["CANCELLED"]), "CLEAN");
});

test("projects room state from every non-cancelled task", () => {
  assert.equal(deriveRoomReadiness("CLEAN", ["PENDING"]), "DIRTY");
  assert.equal(deriveRoomReadiness("CLEAN", ["IN_PROGRESS"]), "IN_PROGRESS");
  assert.equal(deriveRoomReadiness("CLEAN", ["COMPLETED"]), "INSPECTION");
  assert.equal(deriveRoomReadiness("DIRTY", ["INSPECTED"]), "CLEAN");
});

test("a room is not ready while any task remains open or requires rework", () => {
  assert.equal(deriveRoomReadiness("CLEAN", ["INSPECTED", "ASSIGNED"]), "DIRTY");
  assert.equal(deriveRoomReadiness("CLEAN", ["IN_PROGRESS", "BLOCKED"]), "DIRTY");
  assert.equal(deriveRoomReadiness("CLEAN", ["COMPLETED", "PENDING"]), "DIRTY");
});

test("rejects unknown runtime statuses rather than silently projecting readiness", () => {
  assert.throws(() => deriveRoomReadiness("UNKNOWN", []), /Room status is invalid/);
  assert.throws(() => deriveRoomReadiness("CLEAN", ["UNKNOWN"]), /task status is invalid/);
});
