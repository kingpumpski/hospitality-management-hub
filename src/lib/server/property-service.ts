import "server-only";
import { prisma } from "@/lib/server/prisma";
import { assertTenantAccess, type TrustedTenantContext } from "@/lib/server/tenant-context";

export interface PropertySummary {
  id: string;
  name: string;
  type: string;
  address: string | null;
  timezone: string;
}

/** Reads only properties explicitly included in the trusted server context. */
export async function listAccessibleProperties(
  context: TrustedTenantContext,
): Promise<PropertySummary[]> {
  assertTenantAccess(context, { permission: "property.view" });
  if (context.propertyIds.length === 0) return [];

  return prisma.property.findMany({
    where: { id: { in: [...context.propertyIds] } },
    select: { id: true, name: true, type: true, address: true, timezone: true },
    orderBy: { name: "asc" },
  });
}

/** Every property read is both permission-checked and scope-filtered. */
export async function getAccessibleProperty(
  context: TrustedTenantContext,
  propertyId: string,
): Promise<PropertySummary | null> {
  assertTenantAccess(context, { permission: "property.view", propertyId });
  return prisma.property.findFirst({
    where: { id: { equals: propertyId, in: [...context.propertyIds] } },
    select: { id: true, name: true, type: true, address: true, timezone: true },
  });
}
