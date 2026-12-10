/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

test("PostgreSQL enforces role assignment target, scope and tenant invariants", { timeout: 30000 }, async () => {
  const now = new Date();
  const startedAt = new Date(now.getTime() - 60_000);

  const orgA = await prisma.organization.create({ data: { name: "Integrity Org A" } });
  const orgB = await prisma.organization.create({ data: { name: "Integrity Org B" } });

  const identityA = await prisma.externalIdentity.create({
    data: { issuer: "https://ci.example.test", subject: "integrity-a" },
  });
  const identityB = await prisma.externalIdentity.create({
    data: { issuer: "https://ci.example.test", subject: "integrity-b" },
  });

  const membershipA = await prisma.organizationMembership.create({
    data: { organizationId: orgA.id, identityId: identityA.id, status: "ACTIVE", startedAt },
  });
  const membershipB = await prisma.organizationMembership.create({
    data: { organizationId: orgB.id, identityId: identityB.id, status: "ACTIVE", startedAt },
  });

  const propertyA = await prisma.property.create({
    data: { organizationId: orgA.id, name: "Integrity Property A", type: "HOTEL" },
  });
  const propertyB = await prisma.property.create({
    data: { organizationId: orgB.id, name: "Integrity Property B", type: "HOTEL" },
  });

  const propertyMembershipA = await prisma.propertyMembership.create({
    data: {
      organizationMembershipId: membershipA.id,
      propertyId: propertyA.id,
      status: "ACTIVE",
      startedAt,
    },
  });
  const crossTenantPropertyMembership = await prisma.propertyMembership.create({
    data: {
      organizationMembershipId: membershipA.id,
      propertyId: propertyB.id,
      status: "ACTIVE",
      startedAt,
    },
  });

  const organizationRoleA = await prisma.role.create({
    data: {
      organizationId: orgA.id,
      key: "integrity-org-admin",
      name: "Integrity organization administrator",
      scope: "ORGANIZATION",
    },
  });
  const propertyRoleA = await prisma.role.create({
    data: {
      organizationId: orgA.id,
      key: "integrity-property-agent",
      name: "Integrity property agent",
      scope: "PROPERTY",
    },
  });
  const platformRole = await prisma.role.create({
    data: {
      key: "integrity-platform-root",
      name: "Integrity platform root",
      scope: "PLATFORM",
    },
  });

  const validOrganizationAssignment = await prisma.roleAssignment.create({
    data: { roleId: organizationRoleA.id, organizationMembershipId: membershipA.id },
  });
  const validPropertyAssignment = await prisma.roleAssignment.create({
    data: { roleId: propertyRoleA.id, propertyMembershipId: propertyMembershipA.id },
  });
  assert.ok(validOrganizationAssignment.id);
  assert.ok(validPropertyAssignment.id);

  await assert.rejects(() => prisma.roleAssignment.create({
    data: { roleId: organizationRoleA.id, organizationMembershipId: membershipB.id },
  }), /constraint|organization|tenant|scope/i);

  await assert.rejects(() => prisma.roleAssignment.create({
    data: { roleId: propertyRoleA.id, organizationMembershipId: membershipA.id },
  }), /constraint|organization|tenant|scope/i);

  await assert.rejects(() => prisma.roleAssignment.create({
    data: { roleId: platformRole.id, organizationMembershipId: membershipA.id },
  }), /constraint|platform|principal/i);

  await assert.rejects(() => prisma.roleAssignment.create({
    data: { roleId: propertyRoleA.id, propertyMembershipId: crossTenantPropertyMembership.id },
  }), /constraint|organization|tenant|scope/i);

  await assert.rejects(() => prisma.roleAssignment.create({
    data: { roleId: organizationRoleA.id },
  }), /constraint|scope|target/i);

  await assert.rejects(() => prisma.organizationMembership.update({
    where: { id: membershipA.id },
    data: { status: "SUSPENDED" },
  }), /constraint|active|membership/i);

  await assert.rejects(() => prisma.propertyMembership.update({
    where: { id: propertyMembershipA.id },
    data: { status: "REVOKED" },
  }), /constraint|active|membership/i);

  await assert.rejects(() => prisma.property.update({
    where: { id: propertyA.id },
    data: { organizationId: orgB.id },
  }), /constraint|organization|tenant/i);

  await assert.rejects(() => prisma.role.update({
    where: { id: organizationRoleA.id },
    data: { scope: "PROPERTY" },
  }), /constraint|organization|tenant|scope/i);
});

test.after(async () => {
  await prisma.$disconnect();
});
