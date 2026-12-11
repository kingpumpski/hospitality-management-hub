/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const policy = require("../../.housekeeping-build/modules/housekeeping/room-board-policy.js");
const { getHousekeepingLane } = policy;

test("maps every room status to its explicit housekeeping lane", () => {
  assert.equal(getHousekeepingLane("CLEAN"), "ready");
  assert.equal(getHousekeepingLane("DIRTY"), "needs_cleaning");
  assert.equal(getHousekeepingLane("IN_PROGRESS"), "cleaning_in_progress");
  assert.equal(getHousekeepingLane("INSPECTION"), "awaiting_inspection");
  assert.equal(getHousekeepingLane("OUT_OF_SERVICE"), "out_of_service");
});


test("filters housekeeping rooms by room number, type, floor, status and lane", () => {
  const rooms = [
    { number: "102", type: "Deluxe", floor: 1, status: "DIRTY", lane: "needs_cleaning" },
    { number: "12", type: "Suite", floor: 2, status: "CLEAN", lane: "ready" },
    { number: "PH1", type: "Penthouse", floor: null, status: "INSPECTION", lane: "awaiting_inspection" },
  ];
  assert.deepEqual(policy.filterAndSortHousekeepingRooms(rooms, { query: "deluxe" }), [rooms[0]]);
  assert.deepEqual(policy.filterAndSortHousekeepingRooms(rooms, { query: "2" }), [rooms[1], rooms[0]]);
  assert.deepEqual(policy.filterAndSortHousekeepingRooms(rooms, { status: "clean" }), [rooms[1]]);
  assert.deepEqual(policy.filterAndSortHousekeepingRooms(rooms, { query: "awaiting" }), [rooms[2]]);
});

test("sorts room numbers naturally and does not mutate the input array", () => {
  const rooms = [
    { number: "102", type: "Standard", floor: 1, status: "CLEAN", lane: "ready" },
    { number: "12", type: "Standard", floor: 1, status: "CLEAN", lane: "ready" },
    { number: "2", type: "Standard", floor: 1, status: "CLEAN", lane: "ready" },
  ];
  const sorted = policy.filterAndSortHousekeepingRooms(rooms);
  assert.deepEqual(sorted.map((room) => room.number), ["2", "12", "102"]);
  assert.deepEqual(rooms.map((room) => room.number), ["102", "12", "2"]);
});

test("sorts by floor with unassigned floors last and supports status sorting", () => {
  const rooms = [
    { number: "A1", type: "Suite", floor: null, status: "INSPECTION", lane: "awaiting_inspection" },
    { number: "B1", type: "Standard", floor: 2, status: "DIRTY", lane: "needs_cleaning" },
    { number: "C1", type: "Standard", floor: 1, status: "CLEAN", lane: "ready" },
  ];
  assert.deepEqual(policy.filterAndSortHousekeepingRooms(rooms, { sortBy: "floor" }).map((room) => room.number), ["C1", "B1", "A1"]);
  assert.deepEqual(policy.filterAndSortHousekeepingRooms(rooms, { sortBy: "status" }).map((room) => room.status), ["CLEAN", "DIRTY", "INSPECTION"]);
});

test("returns an empty list when filters have no matches", () => {
  const rooms = [{ number: "101", type: "Standard", floor: 1, status: "CLEAN", lane: "ready" }];
  assert.deepEqual(policy.filterAndSortHousekeepingRooms(rooms, { query: "not-a-room" }), []);
});
