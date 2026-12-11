/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const policy = require("../../.reservation-build/modules/hotel-pms/reservation-policy.js");

const reservation = (overrides = {}) => ({
  id: "reservation-1", organizationId: "org-1", propertyId: "property-1",
  guestProfileId: "guest-profile-1", roomIds: ["room-101"],
  checkIn: "2026-12-20T14:00:00+00:00", checkOut: "2026-12-22T11:00:00+00:00",
  status: "PENDING", ...overrides,
});

test("validates tenant-owned guest reference, rooms and explicit stay instants", () => {
  assert.deepEqual(policy.validateReservationDraft(reservation()), []);
  const invalid = reservation({ guestProfileId: "", roomIds: ["room-101", "room-101"], checkOut: "2026-12-20T14:00:00" });
  const errors = policy.validateReservationDraft(invalid);
  assert.ok(errors.some((e) => e.includes("guest profile")));
  assert.ok(errors.some((e) => e.includes("only once")));
  assert.ok(errors.some((e) => e.includes("explicit timezone")));
});

test("detects same-property room conflicts for blocking reservation states", () => {
  const requested = reservation({ id: "new", status: "PENDING" });
  const existing = reservation({ id: "existing", status: "CONFIRMED" });
  const conflicts = policy.findReservationConflicts(requested, [existing]);
  assert.equal(conflicts.length, 1);
  assert.deepEqual(conflicts[0].conflictingRoomIds, ["room-101"]);
  assert.throws(() => policy.assertNoReservationConflicts(requested, [existing]), /Room availability conflict/);
});

test("uses half-open stay windows and ignores non-blocking or other-property reservations", () => {
  const requested = reservation({ id: "new", checkIn: "2026-12-22T11:00:00Z", checkOut: "2026-12-24T11:00:00Z" });
  const checkoutBoundary = reservation({ id: "old", checkIn: "2026-12-20T14:00:00Z", checkOut: "2026-12-22T11:00:00Z", status: "CHECKED_IN" });
  const cancelled = reservation({ id: "cancelled", status: "CANCELLED" });
  const otherProperty = reservation({ id: "other-property", propertyId: "property-2" });
  assert.deepEqual(policy.findReservationConflicts(requested, [checkoutBoundary, cancelled, otherProperty]), []);
});

test("checks all rooms and excludes the reservation being edited", () => {
  const requested = reservation({ id: "edit-me", roomIds: ["room-101", "room-102"] });
  const existing = reservation({ id: "existing", roomIds: ["room-102", "room-103"], status: "PENDING" });
  const conflicts = policy.findReservationConflicts(requested, [requested, existing]);
  assert.equal(conflicts.length, 1);
  assert.deepEqual(conflicts[0].conflictingRoomIds, ["room-102"]);
});

test("fails closed when existing blocking reservation has invalid stay dates", () => {
  const requested = reservation({ id: "new" });
  const corrupt = reservation({ id: "corrupt", checkOut: "not-a-date", status: "CONFIRMED" });
  assert.throws(() => policy.findReservationConflicts(requested, [corrupt]), /invalid stay window/);
});

test("enforces reservation lifecycle and no-show timing", () => {
  const pending = reservation();
  const confirmed = policy.transitionReservation(pending, "CONFIRMED");
  assert.equal(confirmed.status, "CONFIRMED");
  assert.equal(policy.canMarkReservationNoShow(confirmed, "2026-12-20T13:59:59Z"), false);
  assert.equal(policy.canMarkReservationNoShow(confirmed, "2026-12-20T14:00:00Z"), true);
  assert.throws(() => policy.transitionReservation(confirmed, "NO_SHOW"), /at or after/);
  assert.equal(policy.transitionReservation(confirmed, "NO_SHOW", "2026-12-20T14:00:00Z").status, "NO_SHOW");
  assert.equal(policy.transitionReservation(confirmed, "CHECKED_IN").status, "CHECKED_IN");
  assert.equal(policy.transitionReservation({ ...confirmed, status: "CHECKED_IN" }, "CHECKED_OUT").status, "CHECKED_OUT");
  assert.deepEqual(policy.getAllowedReservationTransitions("CHECKED_OUT"), []);
});
