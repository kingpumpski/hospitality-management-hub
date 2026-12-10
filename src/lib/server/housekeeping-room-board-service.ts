import "server-only";
import { withTenantDatabaseContext } from "@/lib/server/tenant-database";
import { assertTenantAccess, type TrustedTenantContext } from "@/lib/server/tenant-context";
import { getHousekeepingLane } from "@/modules/housekeeping/room-board-policy";

export class InvalidHousekeepingCursorError extends Error {
  constructor() {
    super("Invalid housekeeping room cursor");
    this.name = "InvalidHousekeepingCursorError";
  }
}

/** Read-only room-status board; task execution is not modeled by the current schema. */
export async function listHousekeepingRoomBoard(
  context: TrustedTenantContext,
  propertyId: string,
  options: { limit?: number; cursor?: string } = {},
) {
  assertTenantAccess(context, { permission: "housekeeping.rooms.view", propertyId });

  const property = await withTenantDatabaseContext(context.tenantId, (transaction) =>
    transaction.property.findFirst({
      where: { id: propertyId, organizationId: context.tenantId },
      select: { id: true, name: true },
    }),
  );
  if (!property) return null;

  const limit = Math.min(100, Math.max(1, Math.trunc(options.limit ?? 50) || 50));
  if (options.cursor) {
    const cursorExists = await withTenantDatabaseContext(context.tenantId, (transaction) =>
      transaction.room.findFirst({
        where: { id: options.cursor, propertyId },
        select: { id: true },
      }),
    );
    if (!cursorExists) throw new InvalidHousekeepingCursorError();
  }

  const [counts, rows] = await withTenantDatabaseContext(context.tenantId, (transaction) => Promise.all([
    transaction.room.groupBy({
      by: ["status"],
      where: { propertyId },
      _count: { _all: true },
    }),
    transaction.room.findMany({
      where: { propertyId },
      ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
      take: limit + 1,
      orderBy: [{ number: "asc" }, { id: "asc" }],
      select: { id: true, number: true, floor: true, type: true, status: true },
    }),
  ]));

  const hasMore = rows.length > limit;
  return {
    property,
    summary: counts.reduce<Record<string, number>>((result, item) => {
      result[item.status] = item._count._all;
      return result;
    }, {}),
    data: rows.slice(0, limit).map((room) => ({
      ...room,
      lane: getHousekeepingLane(room.status),
    })),
    page: {
      limit,
      hasMore,
      nextCursor: hasMore ? rows[limit - 1]?.id ?? null : null,
    },
    operationalScope: "room_status_only",
  };
}
