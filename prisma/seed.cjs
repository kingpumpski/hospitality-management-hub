const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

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
    code: "organization.membership.view",
    description: "View organization membership records and assigned property roles.",
  },
];

async function main() {
  for (const permission of permissions) {
    await prisma.permission.upsert({
      where: { code: permission.code },
      create: permission,
      update: { description: permission.description },
    });
  }
  process.stdout.write(`Ensured ${permissions.length} GHOP platform permissions.\n`);
}

main()
  .catch((error) => {
    process.stderr.write("Permission seed failed.\n");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
