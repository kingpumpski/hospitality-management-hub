/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { PrismaClient } = require("@prisma/client");
const {
  processOutboxBatch,
  disconnectOutboxPrisma,
} = require("../../.outbox-build/lib/server/outbox-worker");

const appPrisma = new PrismaClient();

test("outbox worker uses isolated cross-tenant event privileges and safe retries", { timeout: 30000 }, async () => {
  assert.ok(process.env.OUTBOX_DATABASE_URL, "OUTBOX_DATABASE_URL must be configured for the worker test");

  const organization = await appPrisma.organization.create({
    data: { name: "Outbox Worker Test Organization" },
  });

  // Keep cleanup strictly inside this test's event namespace; never alter unrelated events.
  await appPrisma.outboxEvent.updateMany({
    where: {
      eventType: { in: ["ci.outbox.success", "ci.outbox.retry"] },
      status: { in: ["PENDING", "PROCESSING"] },
    },
    data: {
      status: "DELIVERED",
      processedAt: new Date(),
      lockedAt: null,
      lockedBy: null,
    },
  });

  const deliveredEvent = await appPrisma.outboxEvent.create({
    data: {
      organizationId: organization.id,
      eventType: "ci.outbox.success",
      aggregateType: "Test",
      aggregateId: "success-1",
      dedupeKey: "ci-outbox-success-1",
      payload: { safe: true },
    },
  });
  const retryEvent = await appPrisma.outboxEvent.create({
    data: {
      organizationId: organization.id,
      eventType: "ci.outbox.retry",
      aggregateType: "Test",
      aggregateId: "retry-1",
      dedupeKey: "ci-outbox-retry-1",
      payload: { safe: true },
    },
  });

  const workerClient = new PrismaClient({
    datasources: { db: { url: process.env.OUTBOX_DATABASE_URL } },
  });
  await assert.rejects(() => workerClient.property.findMany({ take: 1 }));

  const handled = [];
  const result = await processOutboxBatch("ci-worker-isolation", {
    "ci.outbox.success": async (event) => { handled.push(event.id); },
    "ci.outbox.retry": async () => { throw new Error("do not persist this exception text"); },
  }, { batchSize: 10, leaseSeconds: 30 });

  assert.equal(result.claimed, 2);
  assert.equal(result.delivered, 1);
  assert.equal(result.retried, 1);
  assert.equal(result.deadLettered, 0);
  assert.deepEqual(handled, [deliveredEvent.id]);

  const [delivered, retried] = await Promise.all([
    appPrisma.outboxEvent.findUnique({ where: { id: deliveredEvent.id } }),
    appPrisma.outboxEvent.findUnique({ where: { id: retryEvent.id } }),
  ]);
  assert.equal(delivered.status, "DELIVERED");
  assert.equal(retried.status, "PENDING");
  assert.equal(retried.lastErrorCode, "DELIVERY_FAILED");
  assert.notEqual(retried.lastErrorCode, "do not persist this exception text");
  await workerClient.$disconnect();
});

test.after(async () => {
  await disconnectOutboxPrisma();
  await appPrisma.$disconnect();
});
