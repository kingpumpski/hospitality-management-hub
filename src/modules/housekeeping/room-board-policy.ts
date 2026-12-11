export type HousekeepingRoomStatus =
  | "CLEAN"
  | "DIRTY"
  | "IN_PROGRESS"
  | "INSPECTION"
  | "OUT_OF_SERVICE";

export type HousekeepingLane =
  | "ready"
  | "needs_cleaning"
  | "cleaning_in_progress"
  | "awaiting_inspection"
  | "out_of_service";

export function getHousekeepingLane(status: HousekeepingRoomStatus): HousekeepingLane {
  switch (status) {
    case "CLEAN":
      return "ready";
    case "DIRTY":
      return "needs_cleaning";
    case "IN_PROGRESS":
      return "cleaning_in_progress";
    case "INSPECTION":
      return "awaiting_inspection";
    case "OUT_OF_SERVICE":
      return "out_of_service";
  }
}


export type HousekeepingRoomRecord = {
  number: string;
  floor: number | null;
  type: string;
  status: string;
  lane: string;
};

export type HousekeepingRoomSort = "room" | "floor" | "status";

export type HousekeepingRoomFilters = {
  query?: string;
  status?: string;
  sortBy?: HousekeepingRoomSort;
};

function compareRoomNumbers(left: string, right: string): number {
  return left.localeCompare(right, undefined, { numeric: true, sensitivity: "base" });
}

/** Client-side presentation helper. It never mutates or changes operational room data. */
export function filterAndSortHousekeepingRooms<T extends HousekeepingRoomRecord>(
  rooms: readonly T[],
  filters: HousekeepingRoomFilters = {},
): T[] {
  const query = filters.query?.trim().toLocaleLowerCase() ?? "";
  const status = filters.status?.trim().toUpperCase() ?? "";
  const sortBy = filters.sortBy ?? "room";

  return rooms
    .filter((room) => {
      const matchesStatus = !status || room.status.toUpperCase() === status;
      const searchable = [room.number, room.type, room.status, room.lane,
        room.floor === null ? "" : String(room.floor)].join(" ").toLocaleLowerCase();
      return matchesStatus && (!query || searchable.includes(query));
    })
    .slice()
    .sort((left, right) => {
      if (sortBy === "floor") {
        if (left.floor === null && right.floor !== null) return 1;
        if (right.floor === null && left.floor !== null) return -1;
        const floorOrder = (left.floor ?? 0) - (right.floor ?? 0);
        return floorOrder || compareRoomNumbers(left.number, right.number);
      }
      if (sortBy === "status") {
        return left.status.localeCompare(right.status) || compareRoomNumbers(left.number, right.number);
      }
      return compareRoomNumbers(left.number, right.number);
    });
}
