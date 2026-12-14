export type FrontDeskRoomStatus = "INSPECTED" | "CLEAN" | "DIRTY" | "OCCUPIED" | "OUT_OF_ORDER";
export type FrontDeskPaymentStatus = "SETTLED" | "AUTHORIZED" | "APPROVED_CREDIT" | "NOT_REQUIRED";

export type CheckInCommand = Readonly<{
  reservationId: string;
  organizationId: string;
  propertyId: string;
  guestProfileId: string;
  roomId: string;
  roomOrganizationId: string;
  roomPropertyId: string;
  reservationStatus: "PENDING" | "CONFIRMED" | "CHECKED_IN" | "CHECKED_OUT" | "CANCELLED" | "NO_SHOW";
  roomStatus: FrontDeskRoomStatus;
  guestIdentityVerified: boolean;
  paymentStatus: FrontDeskPaymentStatus;
  hasOtherActiveStay: boolean;
  expectedCheckInAt: string;
  requestedAt: string;
  allowEarlyCheckIn: boolean;
}>;

export type CheckInDecision = Readonly<{
  accepted: boolean;
  errors: readonly string[];
  idempotencyKey: string;
  nextReservationStatus: "CHECKED_IN";
  nextRoomStatus: "OCCUPIED";
}>;

const instantPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
function validInstant(value: string): boolean {
  return instantPattern.test(value) && Number.isFinite(Date.parse(value));
}

/** Pure precondition evaluator. The caller must recheck and persist under a DB transaction/lock. */
export function evaluateCheckIn(command: CheckInCommand): CheckInDecision {
  const errors: string[] = [];
  const required = [
    command.reservationId, command.organizationId, command.propertyId,
    command.guestProfileId, command.roomId, command.roomOrganizationId,
    command.roomPropertyId,
  ];
  if (!required.every((value) => typeof value === "string" && value.trim())) {
    errors.push("Reservation, tenant, guest and room identifiers are required.");
  }
  if (command.organizationId !== command.roomOrganizationId || command.propertyId !== command.roomPropertyId) {
    errors.push("Assigned room must belong to the reservation organization and property.");
  }
  if (command.reservationStatus !== "CONFIRMED") errors.push("Only a confirmed reservation can be checked in.");
  if (command.roomStatus !== "INSPECTED") errors.push("Room must be inspected and released as ready before check-in.");
  if (!command.guestIdentityVerified) errors.push("Guest identity verification is required before check-in.");
  if (!["SETTLED", "AUTHORIZED", "APPROVED_CREDIT", "NOT_REQUIRED"].includes(command.paymentStatus)) {
    errors.push("Payment or approved-credit clearance is required before check-in.");
  }
  if (command.hasOtherActiveStay) errors.push("Guest already has another active stay requiring resolution.");
  if (!validInstant(command.expectedCheckInAt) || !validInstant(command.requestedAt)) {
    errors.push("Expected and requested check-in times must be explicit-timezone ISO instants.");
  } else if (Date.parse(command.requestedAt) < Date.parse(command.expectedCheckInAt) && !command.allowEarlyCheckIn) {
    errors.push("Early check-in requires an explicit early-arrival approval.");
  }
  return Object.freeze({
    accepted: errors.length === 0,
    errors: Object.freeze(errors),
    idempotencyKey: `frontdesk-checkin:${command.organizationId}:${command.propertyId}:${command.reservationId}`,
    nextReservationStatus: "CHECKED_IN",
    nextRoomStatus: "OCCUPIED",
  });
}

export type CheckOutCommand = Readonly<{
  stayId: string;
  organizationId: string;
  propertyId: string;
  roomId: string;
  stayOrganizationId: string;
  stayPropertyId: string;
  stayStatus: "IN_HOUSE" | "CHECKED_OUT" | "CANCELLED";
  folioOutstandingMinor: number;
  folioCurrency: string;
  approvedCreditSettlement: boolean;
  allChargesPosted: boolean;
  requestedAt: string;
}>;

export type CheckOutDecision = Readonly<{
  accepted: boolean;
  errors: readonly string[];
  idempotencyKey: string;
  nextStayStatus: "CHECKED_OUT";
  nextRoomStatus: "DIRTY";
}>;

/** Prevents checkout with unsettled balances or unposted charges; never mutates financial records. */
export function evaluateCheckOut(command: CheckOutCommand): CheckOutDecision {
  const errors: string[] = [];
  if (![command.stayId, command.organizationId, command.propertyId, command.roomId].every((value) => typeof value === "string" && value.trim())) {
    errors.push("Stay, tenant, property and room identifiers are required.");
  }
  if (command.organizationId !== command.stayOrganizationId || command.propertyId !== command.stayPropertyId) {
    errors.push("Stay must belong to the active organization and property.");
  }
  if (command.stayStatus !== "IN_HOUSE") errors.push("Only an in-house stay can be checked out.");
  if (!Number.isSafeInteger(command.folioOutstandingMinor) || command.folioOutstandingMinor < 0) {
    errors.push("Folio outstanding balance must be a non-negative safe integer.");
  } else if (command.folioOutstandingMinor > 0 && !command.approvedCreditSettlement) {
    errors.push("Outstanding folio balance requires settlement or an approved credit arrangement.");
  }
  if (!/^[A-Z]{3}$/.test(command.folioCurrency)) errors.push("Folio currency must be a three-letter code.");
  if (!command.allChargesPosted) errors.push("All room, outlet and incidental charges must be posted before checkout.");
  if (!validInstant(command.requestedAt)) errors.push("Checkout time must be an explicit-timezone ISO instant.");
  return Object.freeze({
    accepted: errors.length === 0,
    errors: Object.freeze(errors),
    idempotencyKey: `frontdesk-checkout:${command.organizationId}:${command.propertyId}:${command.stayId}`,
    nextStayStatus: "CHECKED_OUT",
    nextRoomStatus: "DIRTY",
  });
}
