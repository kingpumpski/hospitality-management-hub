/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const policy = require("../../.events-build/modules/events/event-policy.js");
const event = (overrides = {}) => ({ id:"event-1", organizationId:"org-1", propertyId:"property-1", venueResourceIds:["hall-a"], startAt:"2026-12-20T10:00:00Z", endAt:"2026-12-20T14:00:00Z", status:"CONFIRMED", ...overrides });
test("validates event windows and unique venue resources", () => {
  assert.deepEqual(policy.validateEventBooking(event()), []);
  assert.ok(policy.validateEventBooking(event({ venueResourceIds:["", ""] })).length);
  assert.ok(policy.validateEventBooking(event({ endAt:"2026-12-20T10:00:00" })).length);
});
test("detects overlapping bookings for the same venue in the same tenant/property", () => {
  assert.equal(policy.findEventResourceConflicts(event({id:"new"}), [event({id:"old"})]).length, 1);
  assert.equal(policy.findEventResourceConflicts(event({id:"new",startAt:"2026-12-20T14:00:00Z",endAt:"2026-12-20T18:00:00Z"}), [event({id:"old"})]).length, 0);
  assert.equal(policy.findEventResourceConflicts(event({id:"new"}), [event({id:"other",propertyId:"property-2"})]).length, 0);
  assert.equal(policy.findEventResourceConflicts(event({id:"new"}), [event({id:"cancelled",status:"CANCELLED"})]).length, 0);
});
test("enforces event lifecycle and prevents confirmation conflicts", () => {
  const enquiry = event({status:"ENQUIRY"});
  assert.equal(policy.transitionEvent(enquiry,"QUOTED").status,"QUOTED");
  assert.throws(() => policy.transitionEvent(enquiry,"COMPLETED"), /cannot transition/);
  assert.throws(() => policy.transitionEvent(event({id:"new",status:"QUOTED"}),"CONFIRMED",[event({id:"old"})]), /resource conflict/);
});
