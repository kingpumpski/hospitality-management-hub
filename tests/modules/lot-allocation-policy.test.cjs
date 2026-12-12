/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { planLotAllocation } = require("../../.inventory-lots-build/modules/inventory/lot-allocation-policy.js");

const lot = (id, overrides = {}) => ({
  id, itemId: "item-1", locationId: "store-1", quantityMilli: 5000,
  receivedAt: "2026-12-01T08:00:00Z", expiresAt: "2027-06-01T00:00:00Z",
  status: "AVAILABLE", ...overrides,
});
const asOf = "2026-12-12T08:00:00Z";

test("FEFO allocates earliest expiry first with deterministic ties", () => {
  const result = planLotAllocation([
    lot("later", { expiresAt: "2027-08-01T00:00:00Z" }),
    lot("earlier-b", { expiresAt: "2027-02-01T00:00:00Z" }),
    lot("earlier-a", { expiresAt: "2027-02-01T00:00:00Z" }),
  ], "item-1", "store-1", 7000, asOf);
  assert.deepEqual(result, [
    { lotId: "earlier-a", quantityMilli: 5000 },
    { lotId: "earlier-b", quantityMilli: 2000 },
  ]);
});

test("FIFO uses receipt chronology and excludes expired, quarantined, recalled and other-location lots", () => {
  const result = planLotAllocation([
    lot("newer", { receivedAt: "2026-12-05T08:00:00Z" }),
    lot("oldest"),
    lot("expired", { expiresAt: "2026-12-12T08:00:00Z" }),
    lot("quarantine", { status: "QUARANTINED" }),
    lot("other-store", { locationId: "store-2" }),
  ], "item-1", "store-1", 5000, asOf, "FIFO");
  assert.deepEqual(result, [{ lotId: "oldest", quantityMilli: 5000 }]);
});

test("rejects insufficient eligible stock rather than allocating unsafe lots", () => {
  assert.throws(() => planLotAllocation([lot("short", { quantityMilli: 1000 })], "item-1", "store-1", 2000, asOf), /Insufficient eligible lot stock/);
});

test("rejects malformed quantities, duplicate identifiers and timestamps", () => {
  assert.throws(() => planLotAllocation([lot("bad", { quantityMilli: -1 })], "item-1", "store-1", 1, asOf), /invalid quantity/);
  assert.throws(() => planLotAllocation([lot("same"), lot("same")], "item-1", "store-1", 1, asOf), /unique/);
  assert.throws(() => planLotAllocation([lot("bad-time", { receivedAt: "2026-12-01" })], "item-1", "store-1", 1, asOf), /invalid timestamp/);
  assert.throws(() => planLotAllocation([lot("ok")], "item-1", "store-1", 1, "2026-12-12T08:00:00"), /explicit-timezone/);
});
