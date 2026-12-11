import {
  ReservationState,
  isBlockingReservationState,
  isValidAvailabilityWindow,
  overlapsBookingWindow,
  parseIsoInstant,
} from "./availability-policy";

export type ReservationDraft = Readonly<{
  id: string;
  organizationId: string;
  propertyId: string;
  guestProfileId: string;
  roomIds: readonly string[];
  checkIn: string;
  checkOut: string;
  status: ReservationState;
}>;

export type ReservationConflict = Readonly<{
  reservationId: string;
  conflictingRoomIds: readonly string[];
}>;

const transitions: Readonly<Record<ReservationState, readonly ReservationState[]>> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["CHECKED_IN", "CANCELLED", "NO_SHOW"],
  CHECKED_IN: ["CHECKED_OUT"],
  CHECKED_OUT: [],
  CANCELLED: [],
  NO_SHOW: [],
};

export function canTransitionReservation(from: ReservationState, to: ReservationState): boolean {
  return transitions[from].includes(to);
}

export function getAllowedReservationTransitions(status: ReservationState): readonly ReservationState[] {
  return transitions[status];
}

export function validateReservationDraft(reservation: ReservationDraft): string[] {
  const errors: string[] = [];
  if (![reservation.id, reservation.organizationId, reservation.propertyId, reservation.guestProfileId].every((value) => value.trim())) {
    errors.push("Reservation, organization, property and tenant-owned guest profile identifiers are required.");
  }
  if (reservation.roomIds.length === 0 || reservation.roomIds.some((id) => !id.trim())) {
    errors.push("A reservation requires at least one room.");
  }
  if (new Set(reservation.roomIds).size !== reservation.roomIds.length) errors.push("A room may appear only once in a reservation.");
  const checkIn = parseIsoInstant(reservation.checkIn);
  const checkOut = parseIsoInstant(reservation.checkOut);
  if (!checkIn) errors.push("Check-in must be a valid ISO timestamp with an explicit timezone.");
  if (!checkOut) errors.push("Check-out must be a valid ISO timestamp with an explicit timezone.");
  if (checkIn && checkOut && !isValidAvailabilityWindow(checkIn, checkOut)) {
    errors.push("Check-out must be after check-in and the stay cannot exceed 366 days.");
  }
  return errors;
}

/** Detect conflicts using half-open hotel stays: checkout at the next check-in is not an overlap. */
export function findReservationConflicts(
  requested: ReservationDraft,
  existingReservations: readonly ReservationDraft[],
): readonly ReservationConflict[] {
  const errors = validateReservationDraft(requested);
  if (errors.length) throw new Error(errors.join(" "));
  const requestedStart = parseIsoInstant(requested.checkIn)!;
  const requestedEnd = parseIsoInstant(requested.checkOut)!;
  const requestedRooms = new Set(requested.roomIds);
  const conflicts: ReservationConflict[] = [];

  for (const existing of existingReservations) {
    if (existing.id === requested.id || existing.propertyId !== requested.propertyId ||
        !isBlockingReservationState(existing.status)) continue;
    const existingStart = parseIsoInstant(existing.checkIn);
    const existingEnd = parseIsoInstant(existing.checkOut);
    if (!existingStart || !existingEnd || !isValidAvailabilityWindow(existingStart, existingEnd)) {
      throw new Error(`Existing blocking reservation ${existing.id} has an invalid stay window; resolve the data issue before accepting another booking.`);
    }
    const overlappingRooms = existing.roomIds.filter((roomId) => requestedRooms.has(roomId));
    if (overlappingRooms.length === 0) continue;
    if (overlapsBookingWindow(existingStart, existingEnd, requestedStart, requestedEnd)) {
      conflicts.push(Object.freeze({
        reservationId: existing.id,
        conflictingRoomIds: Object.freeze([...new Set(overlappingRooms)].sort()),
      }));
    }
  }
  return Object.freeze(conflicts);
}

export function assertNoReservationConflicts(
  requested: ReservationDraft,
  existingReservations: readonly ReservationDraft[],
): void {
  const conflicts = findReservationConflicts(requested, existingReservations);
  if (conflicts.length) {
    const details = conflicts.map((conflict) => `${conflict.reservationId} [${conflict.conflictingRoomIds.join(", ")}]`).join("; ");
    throw new Error(`Room availability conflict: ${details}`);
  }
}

export function canMarkReservationNoShow(reservation: ReservationDraft, now: string): boolean {
  if (reservation.status !== "CONFIRMED") return false;
  const checkIn = parseIsoInstant(reservation.checkIn);
  const current = parseIsoInstant(now);
  return Boolean(checkIn && current && current.getTime() >= checkIn.getTime());
}

export function transitionReservation(
  reservation: ReservationDraft,
  next: ReservationState,
  now?: string,
): ReservationDraft {
  const errors = validateReservationDraft(reservation);
  if (errors.length) throw new Error(errors.join(" "));
  if (!canTransitionReservation(reservation.status, next)) throw new Error("Reservation state transition is not permitted.");
  if (next === "NO_SHOW" && (!now || !canMarkReservationNoShow(reservation, now))) {
    throw new Error("A confirmed reservation can be marked no-show only at or after its check-in instant.");
  }
  return Object.freeze({ ...reservation, status: next });
}
