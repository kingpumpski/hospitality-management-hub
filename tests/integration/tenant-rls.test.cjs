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
  const roomA = await prisma.room.create({
    data: { propertyId: propertyA.id, number: "A-101", type: "STANDARD", baseRate: "100.00" },
  });
  const roomB = await prisma.room.create({
    data: { propertyId: propertyB.id, number: "B-201", type: "STANDARD", baseRate: "120.00" },
  });
  const taskA = await prisma.housekeepingTask.create({
    data: {
      organizationId: orgA.id,
      propertyId: propertyA.id,
      roomId: roomA.id,
      taskType: "ROOM_TURNOVER",
      createdByIdentityId: identityA.id,
    },
  });
  await prisma.housekeepingTask.create({
    data: {
      organizationId: orgB.id,
      propertyId: propertyB.id,
      roomId: roomB.id,
      taskType: "ROOM_TURNOVER",
      createdByIdentityId: identityB.id,
    },
  });

  const workflowDefinitionA = await prisma.workflowDefinition.create({
    data: {
      organizationId: orgA.id,
      moduleKey: "housekeeping",
      workflowKey: "room-turnover",
      version: 1,
      name: "Room turnover",
      definition: { stages: ["OPEN", "ASSIGNED", "COMPLETED"] },
      createdByIdentityId: identityA.id,
    },
  });
  const workflowDefinitionB = await prisma.workflowDefinition.create({
    data: {
      organizationId: orgB.id,
      moduleKey: "housekeeping",
      workflowKey: "room-turnover",
      version: 1,
      name: "Room turnover",
      definition: { stages: ["OPEN", "ASSIGNED", "COMPLETED"] },
      createdByIdentityId: identityB.id,
    },
  });
  const workflowInstanceA = await prisma.workflowInstance.create({
    data: {
      organizationId: orgA.id,
      propertyId: propertyA.id,
      definitionId: workflowDefinitionA.id,
      definitionVersion: 1,
      moduleKey: "housekeeping",
      workflowKey: "room-turnover",
      aggregateType: "Room",
      aggregateId: roomA.id,
      currentStage: "ASSIGNED",
      correlationId: "rls-workflow-a",
      idempotencyKey: "rls-workflow-a-start",
      status: "IN_PROGRESS",
      createdByIdentityId: identityA.id,
    },
  });
  const workflowInstanceB = await prisma.workflowInstance.create({
    data: {
      organizationId: orgB.id,
      propertyId: propertyB.id,
      definitionId: workflowDefinitionB.id,
      definitionVersion: 1,
      moduleKey: "housekeeping",
      workflowKey: "room-turnover",
      aggregateType: "Room",
      aggregateId: roomB.id,
      currentStage: "ASSIGNED",
      correlationId: "rls-workflow-b",
      idempotencyKey: "rls-workflow-b-start",
      status: "IN_PROGRESS",
      createdByIdentityId: identityB.id,
    },
  });
  const workflowTaskA = await prisma.workflowTask.create({
    data: {
      organizationId: orgA.id,
      propertyId: propertyA.id,
      workflowInstanceId: workflowInstanceA.id,
      taskKey: "inspect-room",
      title: "Inspect room",
      taskType: "APPROVAL",
      status: "OPEN",
      requiredPermission: "housekeeping.tasks.inspect",
      createdByIdentityId: identityA.id,
      makerCheckerRequired: true,
    },
  });

  await assert.rejects(() => prisma.workflowTask.create({
    data: {
      organizationId: orgA.id,
      propertyId: propertyA.id,
      workflowInstanceId: workflowInstanceA.id,
      taskKey: "invalid-permission-task",
      title: "Invalid permission task",
      taskType: "ACTION",
      status: "OPEN",
      requiredPermission: "permission.does.not.exist",
      createdByIdentityId: identityA.id,
    },
  }));

  await assert.rejects(() => prisma.workflowTask.update({
    where: { id: workflowTaskA.id },
    data: {
      status: "COMPLETED",
      completedByIdentityId: identityA.id,
      completedAt: new Date(),
    },
  }));
  await prisma.workflowTask.create({
    data: {
      organizationId: orgB.id,
      propertyId: propertyB.id,
      workflowInstanceId: workflowInstanceB.id,
      taskKey: "inspect-room",
      title: "Inspect room",
      taskType: "APPROVAL",
      status: "OPEN",
      requiredPermission: "housekeeping.tasks.inspect",
      createdByIdentityId: identityB.id,
      makerCheckerRequired: true,
    },
  });
  const inboxA = await prisma.moduleEventInbox.create({
    data: {
      organizationId: orgA.id,
      propertyId: propertyA.id,
      consumerModule: "housekeeping",
      eventId: "rls-event-a",
      eventType: "reservation.confirmed",
      schemaVersion: 1,
      dedupeKey: "rls-event-a:housekeeping",
      correlationId: "rls-event-correlation-a",
      payload: { reservationId: "res-a" },
    },
  });
  await prisma.moduleEventInbox.create({
    data: {
      organizationId: orgB.id,
      propertyId: propertyB.id,
      consumerModule: "housekeeping",
      eventId: "rls-event-b",
      eventType: "reservation.confirmed",
      schemaVersion: 1,
      dedupeKey: "rls-event-b:housekeeping",
      correlationId: "rls-event-correlation-b",
      payload: { reservationId: "res-b" },
    },
  });
  const notificationA = await prisma.notification.create({
    data: {
      organizationId: orgA.id,
      propertyId: propertyA.id,
      recipientIdentityId: identityA.id,
      sourceEventId: "rls-event-a",
      dedupeKey: "rls-notification-a",
      category: "OPERATIONAL",
      title: "Room ready",
      body: "The assigned room is ready.",
    },
  });
  await prisma.notification.create({
    data: {
      organizationId: orgA.id,
      propertyId: propertyA.id,
      recipientIdentityId: identityB.id,
      sourceEventId: "rls-event-a",
      dedupeKey: "rls-notification-other-user",
      category: "OPERATIONAL",
      title: "Other user notification",
      body: "This must not be visible to identity A.",
    },
  });
  await prisma.notification.create({
    data: {
      organizationId: orgB.id,
      propertyId: propertyB.id,
      recipientIdentityId: identityB.id,
      sourceEventId: "rls-event-b",
      dedupeKey: "rls-notification-b",
      category: "OPERATIONAL",
      title: "Other tenant notification",
      body: "This belongs to tenant B.",
    },
  });

  await assert.rejects(() => prisma.housekeepingTask.create({
    data: {
      organizationId: orgA.id,
      propertyId: propertyB.id,
      roomId: roomB.id,
      taskType: "WRONG_PROPERTY_TENANT",
      createdByIdentityId: identityA.id,
    },
  }));

  await assert.rejects(() => prisma.housekeepingTask.create({
    data: {
      organizationId: orgA.id,
      propertyId: propertyA.id,
      roomId: roomB.id,
      taskType: "WRONG_ROOM_PROPERTY",
      createdByIdentityId: identityA.id,
    },
  }));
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
      "SELECT set_config('app.current_organization_id', $1, true), set_config('app.current_identity_id', $2, true)",
      orgA.id,
      identityA.id,
    );
    const properties = await tx.property.findMany({ select: { id: true, name: true } });
    const rooms = await tx.room.findMany({ select: { number: true } });
    const housekeepingTasks = await tx.housekeepingTask.findMany({
      select: { id: true, organizationId: true },
    });
    const workflowDefinitions = await tx.workflowDefinition.findMany({ select: { id: true, organizationId: true } });
    const workflowInstances = await tx.workflowInstance.findMany({ select: { id: true, organizationId: true } });
    const workflowTasks = await tx.workflowTask.findMany({ select: { id: true, organizationId: true } });
    const notifications = await tx.notification.findMany({ select: { id: true, recipientIdentityId: true } });
    const guests = await tx.guest.findMany({ select: { id: true } });
    return { properties, rooms, housekeepingTasks, workflowDefinitions, workflowInstances, workflowTasks, notifications, guests };
  });
  assert.deepEqual(tenantAData.properties.map((row) => row.id), [propertyA.id]);
  assert.deepEqual(tenantAData.rooms.map((row) => row.number), ["A-101"]);
  assert.deepEqual(tenantAData.housekeepingTasks.map((row) => row.id), [taskA.id]);
  assert.deepEqual(tenantAData.housekeepingTasks.map((row) => row.organizationId), [orgA.id]);
  assert.deepEqual(tenantAData.workflowDefinitions.map((row) => row.id), [workflowDefinitionA.id]);
  assert.deepEqual(tenantAData.workflowDefinitions.map((row) => row.organizationId), [orgA.id]);
  assert.deepEqual(tenantAData.workflowInstances.map((row) => row.id), [workflowInstanceA.id]);
  assert.deepEqual(tenantAData.workflowTasks.map((row) => row.id), [workflowTaskA.id]);
  assert.deepEqual(tenantAData.notifications.map((row) => row.id), [notificationA.id]);
  assert.deepEqual(tenantAData.notifications.map((row) => row.recipientIdentityId), [identityA.id]);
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

  await assert.rejects(() => prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE ghop_app");
    await tx.$queryRawUnsafe(
      "SELECT set_config('app.current_organization_id', $1, true)",
      orgA.id,
    );
    return tx.workflowInstance.create({
      data: {
        organizationId: orgB.id,
        propertyId: propertyB.id,
        definitionId: workflowDefinitionB.id,
        definitionVersion: 1,
        moduleKey: "housekeeping",
        workflowKey: "room-turnover",
        aggregateType: "Room",
        aggregateId: roomB.id,
        currentStage: "ASSIGNED",
        correlationId: "rls-cross-tenant-workflow",
        idempotencyKey: "rls-cross-tenant-workflow",
        createdByIdentityId: identityA.id,
      },
    });
  }));

  await assert.rejects(() => prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE ghop_app");
    await tx.$queryRawUnsafe(
      "SELECT set_config('app.current_organization_id', $1, true)",
      orgA.id,
    );
    return tx.workflowTask.create({
      data: {
        organizationId: orgA.id,
        propertyId: propertyA.id,
        workflowInstanceId: workflowInstanceB.id,
        taskKey: "cross-tenant-task",
        title: "Cross tenant task",
        requiredPermission: "housekeeping.tasks.inspect",
        createdByIdentityId: identityA.id,
      },
    });
  }));

  await assert.rejects(() => prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE ghop_app");
    await tx.$queryRawUnsafe(
      "SELECT set_config('app.current_organization_id', $1, true)",
      orgA.id,
    );
    return tx.housekeepingTask.create({
      data: {
        organizationId: orgB.id,
        propertyId: propertyB.id,
        roomId: roomB.id,
        taskType: "CROSS_TENANT_ATTEMPT",
        createdByIdentityId: identityA.id,
      },
    });
  }));

  await assert.rejects(() => prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE ghop_app");
    await tx.$queryRawUnsafe(
      "SELECT set_config('app.current_organization_id', $1, true), set_config('app.current_identity_id', $2, true)",
      orgA.id,
      identityA.id,
    );
    return tx.moduleEventInbox.findMany();
  }));

  const workerInbox = await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE ghop_worker");
    return tx.moduleEventInbox.findMany({ select: { id: true, organizationId: true } });
  });
  assert.deepEqual(workerInbox.map((row) => row.organizationId).sort(), [orgA.id, orgB.id].sort());
  await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE ghop_worker");
    await tx.moduleEventInbox.update({
      where: { id: inboxA.id },
      data: { status: "PROCESSED", processedAt: new Date() },
    });
  });

  const workerNotification = await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE ghop_notification_worker");
    await tx.$queryRawUnsafe(
      "SELECT set_config('app.current_organization_id', $1, true)",
      orgA.id,
    );
    return tx.notification.create({
      data: {
        organizationId: orgA.id,
        propertyId: propertyA.id,
        recipientIdentityId: identityA.id,
        sourceEventId: "rls-event-a",
        dedupeKey: "rls-worker-notification-a",
        category: "OPERATIONAL",
        title: "Worker notification",
        body: "Delivered only to an active tenant member.",
      },
    });
  });
  assert.ok(workerNotification.id);

  await assert.rejects(() => prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE ghop_notification_worker");
    await tx.$queryRawUnsafe(
      "SELECT set_config('app.current_organization_id', $1, true)",
      orgA.id,
    );
    return tx.notification.create({
      data: {
        organizationId: orgA.id,
        propertyId: propertyA.id,
        recipientIdentityId: identityB.id,
        dedupeKey: "rls-worker-notification-wrong-recipient",
        category: "SECURITY",
        title: "Invalid recipient",
        body: "Identity B is not an active member of tenant A.",
      },
    });
  }));

  await assert.rejects(() => prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE ghop_notification_worker");
    await tx.$queryRawUnsafe(
      "SELECT set_config('app.current_organization_id', $1, true)",
      orgA.id,
    );
    return tx.notification.create({
      data: {
        organizationId: orgA.id,
        propertyId: propertyB.id,
        recipientIdentityId: identityA.id,
        dedupeKey: "rls-worker-notification-wrong-property",
        category: "SECURITY",
        title: "Invalid property",
        body: "Property B belongs to tenant B.",
      },
    });
  }));

  await assert.rejects(() => prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL ROLE ghop_app");
    await tx.$queryRawUnsafe(
      "SELECT set_config('app.current_organization_id', $1, true), set_config('app.current_identity_id', $2, true)",
      orgA.id,
      identityA.id,
    );
    return tx.notification.create({
      data: {
        organizationId: orgA.id,
        propertyId: propertyA.id,
        recipientIdentityId: identityB.id,
        dedupeKey: "rls-forbidden-recipient",
        category: "SECURITY",
        title: "Forbidden recipient",
        body: "This must be rejected.",
      },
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
