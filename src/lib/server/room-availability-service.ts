import "server-only";
import { withTenantDatabaseContext } from "@/lib/server/tenant-database";
import { assertTenantAccess, type TrustedTenantContext } from "@/lib/server/tenant-context";
import { isValidAvailabilityWindow } from "@/modules/hotel-pms/availability-policy";

export class RoomAvailabilityInputError extends Error {
  constructor(readonly field: string) {
    super("Invalid room availability request");
    this.name = "RoomAvailabilityInputError";
  }
}

export class InvalidRoomCursorError extends Error {
  constructor() {
    super("Invalid room cursor");
    this.name = "InvalidRoomCursorError";
  }
}

/**
 * Read-only room availability query. It returns reservation conflicts without
 * exposing guest details or claiming that a room is operationally ready.
 */
export async function listRoomAvailability(
  context: TrustedTenantContext,
  propertyId: string,
  window: { checkIn: Date; checkOut: Date },
  options: { limit?: number; cursor?: string } = {},
) {
  assertTenantAccess(context, { permission: "pms.rooms.view", propertyId });

  if (!isValidAvailabilityWindow(window.checkIn, window.checkOut)) {
    throw new RoomAvailabilityInputError("window");
  }

  const property = await withTenantDatabaseContext(context.tenantId, (transaction) =>
    transaction.property.findFirst({
      where: { id: propertyId, organizationId: context.tenantId },
      select: { id: true },
    }),
  );
  if (!property) return null;

  const limit = Math.min(100, Math.max(1, Math.trunc(options.limit ?? 25) || 25));
  if (options.cursor) {
    const cursorExists = await withTenantDatabaseContext(context.tenantId, (transaction) =>
      transaction.room.findFirst({
        where: { id: options.cursor, propertyId },
        select: { id: true },
      }),
    );
    if (!cursorExists) throw new InvalidRoomCursorError();
  }

  const rows = await withTenantDatabaseContext(context.tenantId, (transaction) => transaction.room.findMany({
    where: { propertyId },
    ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
    take: limit + 1,
    orderBy: [{ number: "asc" }, { id: "asc" }],
    select: {
      id: true,
      number: true,
      floor: true,
      type: true,
      status: true,
      reservations: {
        where: {
          propertyId,
          status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN"] },
          checkIn: { lt: window.checkOut },
          checkOut: { gt: window.checkIn },
        },
        orderBy: { checkIn: "asc" },
        select: {
          id: true,
          status: true,
          checkIn: true,
          checkOut: true,
        },
      },
    },
  }));

  const hasMore = rows.length > limit;
  const data = rows.slice(0, limit).map((room) => ({
    id: room.id,
    number: room.number,
    floor: room.floor,
    type: room.type,
    operationalStatus: room.status,
    reservationWindowAvailable: room.reservations.length === 0,
    reservationConflicts: room.reservations,
  }));

  return {
    data,
    window: { checkIn: window.checkIn, checkOut: window.checkOut },
    page: {
      limit,
      hasMore,
      nextCursor: hasMore ? rows[limit - 1]?.id ?? null : null,
    },
  };
}
