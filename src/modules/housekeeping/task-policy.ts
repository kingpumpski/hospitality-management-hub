export type HousekeepingTaskStatus =
  | "PENDING" | "ASSIGNED" | "IN_PROGRESS" | "BLOCKED"
  | "COMPLETED" | "INSPECTED" | "REWORK_REQUIRED" | "CANCELLED";
export type HousekeepingActorRole = "SUPERVISOR" | "ASSIGNEE" | "INSPECTOR";
export type HousekeepingTask = Readonly<{
  id: string; organizationId: string; propertyId: string; roomId: string; taskType: string;
  status: HousekeepingTaskStatus; assignedTo: string | null; dueAt?: string;
  createdAt: string; completedAt?: string; completedBy?: string;
  inspectedAt?: string; inspectedBy?: string; blockReason?: string; reworkReason?: string;
}>;
export type HousekeepingActor = Readonly<{ id: string; role: HousekeepingActorRole }>;
export type HousekeepingTransitionDetails = Readonly<{ assignedTo?: string; reason?: string }>;

const transitions: Readonly<Record<HousekeepingTaskStatus, readonly HousekeepingTaskStatus[]>> = {
  PENDING: ["ASSIGNED", "CANCELLED"],
  ASSIGNED: ["IN_PROGRESS", "BLOCKED", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "BLOCKED"],
  BLOCKED: ["ASSIGNED"],
  COMPLETED: ["INSPECTED", "REWORK_REQUIRED"],
  INSPECTED: [],
  REWORK_REQUIRED: ["ASSIGNED"],
  CANCELLED: [],
};

function validInstant(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value));
}

export function canTransitionHousekeepingTask(from: HousekeepingTaskStatus, to: HousekeepingTaskStatus): boolean {
  return transitions[from].includes(to);
}
export function getAllowedHousekeepingTaskTransitions(status: HousekeepingTaskStatus): readonly HousekeepingTaskStatus[] {
  return transitions[status];
}

export function validateHousekeepingTask(task: HousekeepingTask): string[] {
  const errors: string[] = [];
  if (![task.id, task.organizationId, task.propertyId, task.roomId, task.taskType].every((value) => value.trim())) {
    errors.push("Task, organization, property, room and task type identifiers are required.");
  }
  if (!validInstant(task.createdAt)) errors.push("Task creation time must be a valid ISO timestamp with an explicit timezone.");
  if (task.dueAt && !validInstant(task.dueAt)) errors.push("Task due time must be a valid ISO timestamp with an explicit timezone.");
  if (["ASSIGNED", "IN_PROGRESS", "BLOCKED", "COMPLETED", "INSPECTED", "REWORK_REQUIRED"].includes(task.status) && !task.assignedTo?.trim()) {
    errors.push("This task state requires an assigned staff member.");
  }
  if (["COMPLETED", "INSPECTED", "REWORK_REQUIRED"].includes(task.status) &&
      (!task.completedBy?.trim() || !task.completedAt || !validInstant(task.completedAt))) {
    errors.push("Completed and inspected tasks require a valid completion time and completing staff member.");
  }
  if (task.status === "BLOCKED" && !task.blockReason?.trim()) errors.push("A blocked task requires a reason.");
  if (["INSPECTED", "REWORK_REQUIRED"].includes(task.status) &&
      (!task.inspectedBy?.trim() || !task.inspectedAt || !validInstant(task.inspectedAt))) {
    errors.push("Inspected tasks require an inspection time and inspector.");
  }
  if (task.status === "REWORK_REQUIRED" && !task.reworkReason?.trim()) errors.push("A rework task requires an inspection reason.");
  return errors;
}

export function transitionHousekeepingTask(
  task: HousekeepingTask,
  next: HousekeepingTaskStatus,
  actor: HousekeepingActor,
  now: string,
  details: HousekeepingTransitionDetails = {},
): HousekeepingTask {
  const errors = validateHousekeepingTask(task);
  if (errors.length) throw new Error(errors.join(" "));
  if (!actor.id.trim() || !validInstant(now)) throw new Error("A staff actor and explicit-timezone transition instant are required.");
  if (!canTransitionHousekeepingTask(task.status, next)) throw new Error("Housekeeping task transition is not permitted.");

  if (next === "ASSIGNED") {
    if (actor.role !== "SUPERVISOR" || !details.assignedTo?.trim()) throw new Error("A supervisor must assign the task to a staff member.");
    return Object.freeze({
      ...task, status: "ASSIGNED", assignedTo: details.assignedTo,
      blockReason: undefined, completedAt: undefined, completedBy: undefined,
      inspectedAt: undefined, inspectedBy: undefined, reworkReason: undefined,
    });
  }
  if (next === "CANCELLED") {
    if (actor.role !== "SUPERVISOR") throw new Error("Only a supervisor may cancel an unstarted housekeeping task.");
    return Object.freeze({ ...task, status: "CANCELLED" });
  }
  if (next === "IN_PROGRESS" || next === "COMPLETED" || next === "BLOCKED") {
    if (actor.role !== "ASSIGNEE" || actor.id !== task.assignedTo) throw new Error("Only the assigned staff member may progress this task.");
    if (next === "COMPLETED") {
      if (Date.parse(now) < Date.parse(task.createdAt)) throw new Error("Task completion cannot precede task creation.");
      return Object.freeze({ ...task, status: "COMPLETED", completedAt: now, completedBy: actor.id, blockReason: undefined });
    }
    if (next === "BLOCKED") {
      if (!details.reason?.trim()) throw new Error("A reason is required to block a task.");
      return Object.freeze({ ...task, status: "BLOCKED", blockReason: details.reason.trim() });
    }
    return Object.freeze({ ...task, status: "IN_PROGRESS", blockReason: undefined });
  }
  if (next === "INSPECTED" || next === "REWORK_REQUIRED") {
    if (actor.role !== "INSPECTOR" || actor.id === task.completedBy) {
      throw new Error("Inspection must be performed by a different authorized staff member.");
    }
    if (Date.parse(now) < Date.parse(task.completedAt!)) throw new Error("Inspection cannot precede task completion.");
    if (next === "REWORK_REQUIRED" && !details.reason?.trim()) throw new Error("A reason is required when inspection fails.");
    return Object.freeze({
      ...task, status: next, inspectedAt: now, inspectedBy: actor.id,
      reworkReason: next === "REWORK_REQUIRED" ? details.reason!.trim() : undefined,
    });
  }
  throw new Error("Unsupported housekeeping task transition.");
}
