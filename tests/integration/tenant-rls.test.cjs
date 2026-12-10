/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

test("PostgreSQL RLS denies missing tenant context and isolates tenant rows", { timeout: 30000 }, async () => {
  const orgA = await prisma.organization.create({ data: { name: "RLS Org A" } });
  const orgB = await prisma.organization.create({ data: { name: "RLS Org B" } });

  const identityA = await prisma.externalIdentity.create({
    data: { issuer: "https://rls.example.test", subject: "rls-a" },
  });
  const identityB = await prisma.externalIdentity.create({
    data: { issuer: "https://rls.example.test", subject: "rls-b" },
  });
  await prisma.organizationMembership.create({
    data: { organizationId: orgA.id, identityId: identityA.id, status: "ACTIVE" },
  });
  await prisma.organizationMembership.create({
    data: { organizationId: orgB.id, identityId: identityB.id, status: "ACTIVE" },
  });

  const identityResolution = await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE ghop_app");
    await tx.$queryRawUnsafe(
      "SELECT set_config('app.current_identity_issuer', $1, true), set_config('app.current_identity_subject', $2, true)",
      "https://rls.example.test",
      "rls-a",
    );
    const identity = await tx.externalIdentity.findUnique({
      where: { issuer_subject: { issuer: "https://rls.example.test", subject: "rls-a" } },
      select: { id: true },
    });
    const memberships = await tx.organizationMembership.findMany({
      where: { identityId: identityA.id },
      select: { organizationId: true, organization: { select: { status: true } } },
    });
    const organizations = await tx.organization.findMany({ select: { id: true } });
    return { identity, memberships, organizations };
  });
  assert.equal(identityResolution.identity.id, identityA.id);
  assert.deepEqual(identityResolution.memberships.map((row) => row.organizationId), [orgA.id]);
  assert.deepEqual(identityResolution.organizations.map((row) => row.id), [orgA.id]);

  const propertyA = await prisma.property.create({
    data: { organizationId: orgA.id, name: "RLS Property A", type: "HOTEL" },
  });
  const propertyB = await prisma.property.create({
    data: { organizationId: orgB.id, name: "RLS Property B", type: "HOTEL" },
  });
  await prisma.room.create({
    data: { propertyId: propertyA.id, number: "A-101", type: "STANDARD", baseRate: "100.00" },
  });
  await prisma.room.create({
    data: { propertyId: propertyB.id, number: "B-201", type: "STANDARD", baseRate: "120.00" },
  });
  await prisma.guest.create({
    data: { firstName: "Legacy", lastName: "Guest", email: "legacy-rls@example.test" },
  });

  const withoutTenant = await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE ghop_app");
    return tx.property.findMany({ select: { id: true } });
  });
  assert.deepEqual(withoutTenant, []);

  const tenantAData = await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE ghop_app");
    await tx.$queryRawUnsafe(
      "SELECT set_config('app.current_organization_id', $1, true)",
      orgA.id,
    );
    const properties = await tx.property.findMany({ select: { id: true, name: true } });
    const rooms = await tx.room.findMany({ select: { number: true } });
    const guests = await tx.guest.findMany({ select: { id: true } });
    return { properties, rooms, guests };
  });
  assert.deepEqual(tenantAData.properties.map((row) => row.id), [propertyA.id]);
  assert.deepEqual(tenantAData.rooms.map((row) => row.number), ["A-101"]);
  assert.deepEqual(tenantAData.guests, []);

  await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE ghop_app");
    await tx.$queryRawUnsafe(
      "SELECT set_config('app.current_organization_id', $1, true)",
      orgA.id,
    );
    await tx.property.create({
      data: { organizationId: orgA.id, name: "RLS Tenant A New Property", type: "HOTEL" },
    });
    await tx.auditEvent.create({
      data: {
        organizationId: orgA.id,
        actorIdentityId: identityA.id,
        action: "rls.test",
        entityType: "Property",
        entityId: propertyA.id,
      },
    });
    await tx.outboxEvent.create({
      data: {
        organizationId: orgA.id,
        eventType: "rls.test",
        aggregateType: "Property",
        aggregateId: propertyA.id,
        dedupeKey: "rls-test:tenant-a",
        payload: { propertyId: propertyA.id },
      },
    });
  });

  await assert.rejects(() => prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE ghop_app");
    await tx.$queryRawUnsafe(
      "SELECT set_config('app.current_organization_id', $1, true)",
      orgA.id,
    );
    return tx.auditEvent.create({
      data: {
        organizationId: orgB.id,
        actorIdentityId: identityA.id,
        action: "rls.test.cross-tenant",
        entityType: "Property",
        entityId: propertyB.id,
      },
    });
  }));

  await assert.rejects(() => prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE ghop_app");
    await tx.$queryRawUnsafe(
      "SELECT set_config('app.current_organization_id', $1, true)",
      orgA.id,
    );
    return tx.outboxEvent.create({
      data: {
        organizationId: orgB.id,
        eventType: "rls.test.cross-tenant",
        aggregateType: "Property",
        aggregateId: propertyB.id,
        dedupeKey: "rls-test:tenant-b-forbidden",
        payload: { propertyId: propertyB.id },
      },
    });
  }));

  await assert.rejects(() => prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE ghop_app");
    await tx.$queryRawUnsafe(
      "SELECT set_config('app.current_organization_id', $1, true)",
      orgA.id,
    );
    return tx.property.create({
      data: { organizationId: orgB.id, name: "Cross-tenant write attempt", type: "HOTEL" },
    });
  }));

  const tenantBProperties = await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE ghop_app");
    await tx.$queryRawUnsafe(
      "SELECT set_config('app.current_organization_id', $1, true)",
      orgB.id,
    );
    return tx.property.findMany({ select: { id: true } });
  });
  assert.deepEqual(tenantBProperties.map((row) => row.id), [propertyB.id]);
});

test.after(async () => {
  await prisma.$disconnect();
});
