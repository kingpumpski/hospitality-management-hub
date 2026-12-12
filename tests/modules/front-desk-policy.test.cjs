/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const policy = require("../../.frontdesk-build/modules/hotel-pms/front-desk-policy.js");

const checkIn = (overrides = {}) => ({
  reservationId:"reservation-1", organizationId:"org-1", propertyId:"property-1",
  guestProfileId:"guest-1", roomId:"room-101", roomOrganizationId:"org-1",
  roomPropertyId:"property-1", reservationStatus:"CONFIRMED", roomStatus:"INSPECTED",
  guestIdentityVerified:true, paymentStatus:"AUTHORIZED", hasOtherActiveStay:false,
  expectedCheckInAt:"2026-12-20T14:00:00Z", requestedAt:"2026-12-20T14:05:00Z",
  allowEarlyCheckIn:false, ...overrides,
});
const checkOut = (overrides = {}) => ({
  stayId:"stay-1", organizationId:"org-1", propertyId:"property-1", roomId:"room-101",
  stayOrganizationId:"org-1", stayPropertyId:"property-1", stayStatus:"IN_HOUSE",
  folioOutstandingMinor:0, folioCurrency:"GHS", approvedCreditSettlement:false,
  allChargesPosted:true, requestedAt:"2026-12-22T11:00:00Z", ...overrides,
});

test("accepts check-in only when reservation, room, identity and payment gates pass", () => {
  const result = policy.evaluateCheckIn(checkIn());
  assert.equal(result.accepted, true);
  assert.equal(result.nextReservationStatus, "CHECKED_IN");
  assert.equal(result.nextRoomStatus, "OCCUPIED");
  assert.equal(result.idempotencyKey, "frontdesk-checkin:org-1:property-1:reservation-1");
});

test("blocks unready rooms, unverified guests, cross-property rooms and unresolved active stays", () => {
  const result = policy.evaluateCheckIn(checkIn({
    roomStatus:"DIRTY", guestIdentityVerified:false, roomPropertyId:"property-2", hasOtherActiveStay:true,
  }));
  assert.equal(result.accepted, false);
  assert.ok(result.errors.some((e) => e.includes("inspected")));
  assert.ok(result.errors.some((e) => e.includes("identity")));
  assert.ok(result.errors.some((e) => e.includes("reservation organization and property")));
  assert.ok(result.errors.some((e) => e.includes("another active stay")));
});

test("requires explicit approval for early arrival and validates timezone timestamps", () => {
  const early = checkIn({requestedAt:"2026-12-20T13:00:00Z"});
  assert.ok(policy.evaluateCheckIn(early).errors.some((e) => e.includes("Early check-in")));
  assert.equal(policy.evaluateCheckIn({...early,allowEarlyCheckIn:true}).accepted,true);
  assert.ok(policy.evaluateCheckIn(checkIn({requestedAt:"2026-12-20T14:00:00"})).errors.some((e) => e.includes("explicit-timezone")));
});

test("blocks checkout with unposted charges or an unapproved outstanding balance", () => {
  const result = policy.evaluateCheckOut(checkOut({folioOutstandingMinor:1000,allChargesPosted:false}));
  assert.equal(result.accepted,false);
  assert.ok(result.errors.some((e) => e.includes("approved credit")));
  assert.ok(result.errors.some((e) => e.includes("All room")));
});

test("allows checkout after settlement or approved credit and derives room dirty state", () => {
  assert.equal(policy.evaluateCheckOut(checkOut()).accepted,true);
  const credit = policy.evaluateCheckOut(checkOut({folioOutstandingMinor:2500,approvedCreditSettlement:true}));
  assert.equal(credit.accepted,true);
  assert.equal(credit.nextStayStatus,"CHECKED_OUT");
  assert.equal(credit.nextRoomStatus,"DIRTY");
  assert.equal(credit.idempotencyKey,"frontdesk-checkout:org-1:property-1:stay-1");
});

test("rejects cross-tenant stays and invalid balances", () => {
  assert.ok(policy.evaluateCheckOut(checkOut({stayPropertyId:"property-2"})).errors.some((e) => e.includes("active organization")));
  assert.ok(policy.evaluateCheckOut(checkOut({folioOutstandingMinor:-1})).errors.some((e) => e.includes("non-negative")));
});
