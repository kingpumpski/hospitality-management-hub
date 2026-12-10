export type ReservationState =
  | "PENDING"
  | "CONFIRMED"
  | "CHECKED_IN"
  | "CHECKED_OUT"
  | "CANCELLED"
  | "NO_SHOW";

const BLOCKING_RESERVATION_STATES = new Set<ReservationState>([
  "PENDING",
  "CONFIRMED",
  "CHECKED_IN",
]);

const MAX_WINDOW_MS = 366 * 24 * 60 * 60 * 1000;

export function parseIsoInstant(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    return null;
  }
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) return null;
  return parsed;
}

export function isValidAvailabilityWindow(start: Date, end: Date): boolean {
  const duration = end.getTime() - start.getTime();
  return Number.isFinite(start.getTime()) &&
    Number.isFinite(end.getTime()) &&
    duration > 0 &&
    duration <= MAX_WINDOW_MS;
}

/** Hotel stays use a half-open interval: check-out is not an occupied night. */
export function overlapsBookingWindow(
  existingCheckIn: Date,
  existingCheckOut: Date,
  requestedCheckIn: Date,
  requestedCheckOut: Date,
): boolean {
  return existingCheckIn < requestedCheckOut && existingCheckOut > requestedCheckIn;
}

export function isBlockingReservationState(state: ReservationState): boolean {
  return BLOCKING_RESERVATION_STATES.has(state);
}
