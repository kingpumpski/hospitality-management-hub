export type RoomReadinessStatus = "CLEAN" | "DIRTY" | "IN_PROGRESS" | "INSPECTION" | "OUT_OF_SERVICE";
export type ReadinessTaskStatus =
  | "PENDING" | "ASSIGNED" | "IN_PROGRESS" | "BLOCKED"
  | "COMPLETED" | "INSPECTED" | "REWORK_REQUIRED" | "CANCELLED";

const taskStatuses: readonly string[] = [
  "PENDING", "ASSIGNED", "IN_PROGRESS", "BLOCKED",
  "COMPLETED", "INSPECTED", "REWORK_REQUIRED", "CANCELLED",
];

/**
 * Derives a safe room-board projection from persisted room status and all
 * non-cancelled housekeeping tasks. It never writes Room.status.
 */
export function deriveRoomReadiness(
  currentStatus: RoomReadinessStatus,
  taskStatusesForRoom: readonly ReadinessTaskStatus[],
): RoomReadinessStatus {
  if (!["CLEAN", "DIRTY", "IN_PROGRESS", "INSPECTION", "OUT_OF_SERVICE"].includes(currentStatus)) {
    throw new Error("Room status is invalid.");
  }
  if (!Array.isArray(taskStatusesForRoom) || taskStatusesForRoom.some((status) => !taskStatuses.includes(status))) {
    throw new Error("Housekeeping task status is invalid.");
  }
  if (currentStatus === "OUT_OF_SERVICE") return "OUT_OF_SERVICE";

  const active = taskStatusesForRoom.filter((status) => status !== "CANCELLED");
  if (active.length === 0) return currentStatus;

  // A room is not ready while any task remains unassigned, blocked or in rework.
  if (active.some((status) => ["PENDING", "ASSIGNED", "BLOCKED", "REWORK_REQUIRED"].includes(status))) {
    return "DIRTY";
  }
  if (active.some((status) => status === "IN_PROGRESS")) return "IN_PROGRESS";
  if (active.some((status) => status === "COMPLETED")) return "INSPECTION";
  if (active.every((status) => status === "INSPECTED")) return "CLEAN";

  return currentStatus;
}
