export type EventStatus = "ENQUIRY" | "QUOTED" | "CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
export interface EventBooking {
  id: string; organizationId: string; propertyId: string; venueResourceIds: string[];
  startAt: string; endAt: string; status: EventStatus;
}
const instant = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
function time(value: string): number {
  if (!instant.test(value)) return Number.NaN;
  return Date.parse(value);
}
const blocks = new Set<EventStatus>(["CONFIRMED", "IN_PROGRESS"]);
export function validateEventBooking(event: EventBooking): string[] {
  const errors: string[] = [];
  if (!event.id.trim() || !event.organizationId.trim() || !event.propertyId.trim()) errors.push("Event and tenant identifiers are required.");
  if (!event.venueResourceIds.length || event.venueResourceIds.some((id) => !id.trim()) || new Set(event.venueResourceIds).size !== event.venueResourceIds.length) errors.push("At least one unique venue resource is required.");
  const start = time(event.startAt), end = time(event.endAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) errors.push("Event interval must use explicit-timezone ISO timestamps and end after start.");
  return errors;
}
export function findEventResourceConflicts(requested: EventBooking, existing: readonly EventBooking[]): EventBooking[] {
  const errors = validateEventBooking(requested);
  if (errors.length) throw new Error(errors.join(" "));
  const start = time(requested.startAt), end = time(requested.endAt);
  return existing.filter((candidate) => {
    if (candidate.id === requested.id || !blocks.has(candidate.status)) return false;
    if (candidate.organizationId !== requested.organizationId || candidate.propertyId !== requested.propertyId) return false;
    const candidateErrors = validateEventBooking(candidate);
    if (candidateErrors.length) throw new Error(`Existing event ${candidate.id} has invalid booking data.`);
    return time(candidate.startAt) < end && start < time(candidate.endAt)
      && candidate.venueResourceIds.some((id) => requested.venueResourceIds.includes(id));
  });
}
const transitions: Record<EventStatus, readonly EventStatus[]> = {
  ENQUIRY: ["QUOTED", "CANCELLED"], QUOTED: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["IN_PROGRESS", "CANCELLED"], IN_PROGRESS: ["COMPLETED"],
  COMPLETED: [], CANCELLED: [],
};
export function transitionEvent(event: EventBooking, next: EventStatus, existing: readonly EventBooking[] = []): EventBooking {
  if (!transitions[event.status].includes(next)) throw new Error(`Event cannot transition from ${event.status} to ${next}.`);
  if (next === "CONFIRMED" || next === "IN_PROGRESS") {
    const conflicts = findEventResourceConflicts({ ...event, status: next }, existing);
    if (conflicts.length) throw new Error("Venue resource conflict prevents event confirmation.");
  }
  return { ...event, status: next };
}
export function getAllowedEventTransitions(status: EventStatus): readonly EventStatus[] { return transitions[status]; }
