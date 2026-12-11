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
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(?:Z|[+-](\d{2}):(\d{2}))$/.exec(value);
  if (!match) return null;
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, offsetHourText, offsetMinuteText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  const calendarDate = new Date(Date.UTC(year, month - 1, day));
  if (
    calendarDate.getUTCFullYear() !== year ||
    calendarDate.getUTCMonth() !== month - 1 ||
    calendarDate.getUTCDate() !== day ||
    hour > 23 || minute > 59 || second > 59 ||
    (offsetHourText !== undefined && (Number(offsetHourText) > 23 || Number(offsetMinuteText) > 59))
  ) return null;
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

/** Returns a user-facing validation message, or null when the stay window is valid. */
export function validateAvailabilityInput(checkIn: string, checkOut: string): string | null {
  const start = parseIsoInstant(checkIn);
  if (!start) return "Enter a valid check-in date and time with an explicit UTC offset, such as +00:00.";
  const end = parseIsoInstant(checkOut);
  if (!end) return "Enter a valid check-out date and time with an explicit UTC offset, such as +00:00.";
  if (!isValidAvailabilityWindow(start, end)) {
    return "Check-out must be after check-in and the stay cannot exceed 366 days.";
  }
  return null;
}
