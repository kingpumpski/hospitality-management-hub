/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { getHousekeepingLane } = require("../../.housekeeping-build/modules/housekeeping/room-board-policy.js");

test("maps every room status to its explicit housekeeping lane", () => {
  assert.equal(getHousekeepingLane("CLEAN"), "ready");
  assert.equal(getHousekeepingLane("DIRTY"), "needs_cleaning");
  assert.equal(getHousekeepingLane("IN_PROGRESS"), "cleaning_in_progress");
  assert.equal(getHousekeepingLane("INSPECTION"), "awaiting_inspection");
  assert.equal(getHousekeepingLane("OUT_OF_SERVICE"), "out_of_service");
});
