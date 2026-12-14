async function main() {
  const { PrismaClient } = await import("@prisma/client");
  const catalogueModule = await import("../src/security/permission-catalog.json", { with: { type: "json" } });
  const permissions = catalogueModule.default.permissions;
  const prisma = new PrismaClient();
  try {
    for (const permission of permissions) {
      await prisma.permission.upsert({
        where: { code: permission.code },
        create: { code: permission.code, description: permission.description },
        update: { description: permission.description },
      });
    }
    process.stdout.write(`Ensured ${permissions.length} GHOP permissions from the shared catalogue.\n`);
    process.stdout.write("Role templates remain definitions only; assigning roles requires an authorized tenant administration workflow.\n");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(() => {
  process.stderr.write("Permission seed failed.\n");
  process.exitCode = 1;
});
