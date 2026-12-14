const permissions = [
  {
    code: "property.view",
    description: "View properties explicitly assigned to the member within the active organization.",
  },
  {
    code: "property.create",
    description: "Create a property owned by the active organization.",
  },
  {
    code: "property.update",
    description: "Update configuration fields of an assigned property within the active organization.",
  },
  {
    code: "pms.rooms.view",
    description: "View room inventory and reservation conflicts for assigned properties.",
  },
  {
    code: "housekeeping.rooms.view",
    description: "View room status lanes and housekeeping readiness for assigned properties.",
  },
  {
    code: "housekeeping.tasks.view",
    description: "View housekeeping task queues for assigned properties.",
  },
  {
    code: "housekeeping.tasks.create",
    description: "Create housekeeping tasks for rooms in assigned properties.",
  },
  {
    code: "housekeeping.tasks.assign",
    description: "Assign or cancel housekeeping tasks within assigned properties.",
  },
  {
    code: "housekeeping.tasks.execute",
    description: "Progress tasks assigned to the authenticated member.",
  },
  {
    code: "housekeeping.tasks.inspect",
    description: "Independently inspect completed housekeeping tasks and request rework.",
  },
  {
    code: "organization.membership.view",
    description: "View organization membership records and assigned property roles.",
  },
  {
    code: "organization.roles.view",
    description: "View organization-scoped role definitions and permission grants.",
  },
  {
    code: "organization.roles.manage",
    description: "Create organization-scoped roles and delegate permissions already held by the actor.",
  },
];

async function main() {
  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();
  try {
    for (const permission of permissions) {
      await prisma.permission.upsert({
        where: { code: permission.code },
        create: permission,
        update: { description: permission.description },
      });
    }
    process.stdout.write(`Ensured ${permissions.length} GHOP platform permissions.\n`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(() => {
  process.stderr.write("Permission seed failed.\n");
  process.exitCode = 1;
});
