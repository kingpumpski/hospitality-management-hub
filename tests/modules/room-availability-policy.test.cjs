/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  parseIsoInstant,
  isValidAvailabilityWindow,
  overlapsBookingWindow,
  isBlockingReservationState,
  validateAvailabilityInput,
} = require("../../.pms-build/modules/hotel-pms/availability-policy.js");

test("availability timestamps require an explicit timezone", () => {
  assert.ok(parseIsoInstant("2026-12-10T14:00:00Z") instanceof Date);
  assert.ok(parseIsoInstant("2026-12-10T14:00:00+00:00") instanceof Date);
  assert.equal(parseIsoInstant("2026-12-10"), null);
  assert.equal(parseIsoInstant("not-a-date"), null);
  assert.equal(parseIsoInstant("2026-02-30T14:00:00Z"), null);
  assert.equal(parseIsoInstant("2026-12-10T25:00:00Z"), null);
  assert.equal(parseIsoInstant("2026-12-10T14:60:00Z"), null);
});

test("availability windows must be positive and no longer than one year", () => {
  const start = new Date("2026-12-10T14:00:00Z");
  assert.equal(isValidAvailabilityWindow(start, new Date("2026-12-11T14:00:00Z")), true);
  assert.equal(isValidAvailabilityWindow(start, start), false);
  assert.equal(isValidAvailabilityWindow(new Date("invalid"), start), false);
  assert.equal(isValidAvailabilityWindow(start, new Date("2028-01-01T00:00:00Z")), false);
});

test("room stays use half-open overlap semantics", () => {
  const start = new Date("2026-12-10T14:00:00Z");
  const end = new Date("2026-12-12T11:00:00Z");
  assert.equal(overlapsBookingWindow(start, end, new Date("2026-12-12T11:00:00Z"), new Date("2026-12-14T11:00:00Z")), false);
  assert.equal(overlapsBookingWindow(start, end, new Date("2026-12-11T10:00:00Z"), new Date("2026-12-13T11:00:00Z")), true);
  assert.equal(overlapsBookingWindow(start, end, new Date("2026-12-09T11:00:00Z"), new Date("2026-12-10T14:00:00Z")), false);
});

test("pending, confirmed and checked-in reservations block availability", () => {
  assert.equal(isBlockingReservationState("PENDING"), true);
  assert.equal(isBlockingReservationState("CONFIRMED"), true);
  assert.equal(isBlockingReservationState("CHECKED_IN"), true);
  assert.equal(isBlockingReservationState("CHECKED_OUT"), false);
  assert.equal(isBlockingReservationState("CANCELLED"), false);
  assert.equal(isBlockingReservationState("NO_SHOW"), false);
});

test("availability form validation explains missing offsets and invalid stay windows", () => {
  assert.match(validateAvailabilityInput("", ""), /check-in date and time/i);
  assert.match(validateAvailabilityInput("2026-12-10T14:00:00", "2026-12-12T11:00:00Z"), /explicit UTC offset/i);
  assert.match(validateAvailabilityInput("2026-12-10T14:00:00Z", "2026-12-10T14:00:00Z"), /after check-in/i);
  assert.match(validateAvailabilityInput("2026-12-10T14:00:00Z", "2028-01-01T00:00:00Z"), /366 days/i);
  assert.equal(validateAvailabilityInput("2026-12-10T14:00:00+00:00", "2026-12-12T11:00:00+00:00"), null);
});
