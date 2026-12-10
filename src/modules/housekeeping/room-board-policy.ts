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
