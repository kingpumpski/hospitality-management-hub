/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const events = require("../../.platform-contract-build/modules/integration-contracts.js");
const registry = require("../../.platform-contract-build/modules/registry.js");

test("all modules publish or consume governed cross-module events", () => {
  assert.deepEqual(events.validateDomainEventContracts(), []);
  for (const moduleKey of registry.moduleRegistry.map(item => item.key)) {
    assert.ok(events.getEventsOwnedBy(moduleKey).length || events.getEventsConsumedBy(moduleKey).length, moduleKey);
  }
});

test("event contracts are versioned, owned, permission-gated and PII-minimized", () => {
  for (const contract of events.domainEventContracts) {
    assert.equal(contract.version, 1);
    assert.ok(registry.getModule(contract.owner));
    assert.ok(contract.requiredPermission);
    assert.ok(contract.payloadFields.length > 0);
    assert.ok(!contract.payloadFields.some(field => /email|phone|password|token|cardnumber|guestname/i.test(field)));
  }
});

test("event envelope rejects unknown events, missing identifiers and unapproved payload fields", () => {
  const base = {
    eventId: "evt-1", type: "reservation.confirmed", schemaVersion: 1,
    organizationId: "org-1", correlationId: "corr-1", idempotencyKey: "idem-1",
    occurredAt: "2026-12-14T10:00:00.000Z",
    payload: { reservationId: "res-1", roomId: "room-1", arrivalDate: "2026-12-20", departureDate: "2026-12-22" },
  };
  assert.deepEqual(events.validateDomainEventEnvelope(base), []);
  assert.ok(events.validateDomainEventEnvelope({ ...base, payload: { ...base.payload, guestEmail: "private@example.com" } }).some(x => x.startsWith("unexpected_payload_field")));
  assert.ok(events.validateDomainEventEnvelope({ ...base, type: "unknown.event" }).includes("unknown_event_type"));
  assert.ok(events.validateDomainEventEnvelope({ ...base, organizationId: "" }).some(x => x.includes("organizationId")));
  assert.ok(events.validateDomainEventEnvelope(null).includes("invalid_envelope"));
  assert.ok(events.validateDomainEventEnvelope({ type: 42 }).includes("missing_or_invalid_type"));
});
