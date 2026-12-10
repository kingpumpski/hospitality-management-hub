import "server-only";
import { prisma } from "@/lib/server/prisma";
import { authorize } from "@/security/access-control";
import { assertTenantAccess, type TrustedTenantContext } from "@/lib/server/tenant-context";

export interface PropertySummary {
  id: string;
  name: string;
  type: string;
  address: string | null;
  timezone: string;
}

/** Returns only tenant-owned properties for which the subject has view permission. */
export async function listAccessibleProperties(
  context: TrustedTenantContext,
): Promise<PropertySummary[]> {
  const permittedPropertyIds = context.propertyIds.filter((propertyId) =>
    authorize(context, {
      permission: "property.view",
      tenantId: context.tenantId,
      propertyId,
    }).allowed,
  );
  if (permittedPropertyIds.length === 0) return [];

  return prisma.property.findMany({
    where: {
      organizationId: context.tenantId,
      id: { in: permittedPropertyIds },
    },
    select: { id: true, name: true, type: true, address: true, timezone: true },
    orderBy: { name: "asc" },
  });
}

/** Every property read is permission-checked and organization-scoped. */
export async function getAccessibleProperty(
  context: TrustedTenantContext,
  propertyId: string,
): Promise<PropertySummary | null> {
  assertTenantAccess(context, { permission: "property.view", propertyId });
  return prisma.property.findFirst({
    where: { id: propertyId, organizationId: context.tenantId },
    select: { id: true, name: true, type: true, address: true, timezone: true },
  });
}
