import { Money, addMoney, subtractMoney, money } from "../commerce/money";

export type ServiceSessionStatus = "OPEN" | "BILL_REQUESTED" | "SETTLED" | "CLOSED" | "CANCELLED";
export type ServiceSessionDraft = Readonly<{
  id: string; organizationId: string; propertyId: string; outletId: string;
  tableIds: readonly string[]; covers: number; openedAt: string; status: ServiceSessionStatus;
}>;
export type SessionPayment = Readonly<{ reference: string; capturedAmount: Money }>;

const transitions: Readonly<Record<ServiceSessionStatus, readonly ServiceSessionStatus[]>> = {
  OPEN: ["BILL_REQUESTED", "CANCELLED"],
  BILL_REQUESTED: ["OPEN", "SETTLED"],
  SETTLED: ["CLOSED"],
  CLOSED: [],
  CANCELLED: [],
};

export function canTransitionServiceSession(from: ServiceSessionStatus, to: ServiceSessionStatus): boolean {
  return transitions[from].includes(to);
}
export function getAllowedServiceSessionTransitions(status: ServiceSessionStatus): readonly ServiceSessionStatus[] {
  return transitions[status];
}

export function validateServiceSession(session: ServiceSessionDraft): string[] {
  const errors: string[] = [];
  if (![session.id, session.organizationId, session.propertyId, session.outletId].every((value) => value.trim())) {
    errors.push("Session, organization, property and outlet identifiers are required.");
  }
  if (session.tableIds.length === 0 || session.tableIds.some((id) => !id.trim())) errors.push("A service session requires at least one table.");
  if (new Set(session.tableIds).size !== session.tableIds.length) errors.push("A table may appear only once in a service session.");
  if (!Number.isSafeInteger(session.covers) || session.covers <= 0) errors.push("Session covers must be a positive safe integer.");
  if (!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(session.openedAt) || !Number.isFinite(Date.parse(session.openedAt))) {
    errors.push("Session opening time must be a valid ISO timestamp with an explicit timezone.");
  }
  return errors;
}

export function calculateSessionPaymentBalance(
  totalDue: Money,
  payments: readonly SessionPayment[],
): Readonly<{ captured: Money; outstanding: Money; overpayment: Money }> {
  if (!Number.isSafeInteger(totalDue.amountMinor) || totalDue.amountMinor < 0) throw new Error("Session total due must be a non-negative safe integer.");
  const references = new Set<string>();
  let captured = money(0, totalDue.currency);
  for (const payment of payments) {
    if (!payment.reference.trim() || references.has(payment.reference)) throw new Error("Payment references must be non-empty and unique within a session calculation.");
    references.add(payment.reference);
    if (payment.capturedAmount.currency !== totalDue.currency || !Number.isSafeInteger(payment.capturedAmount.amountMinor) || payment.capturedAmount.amountMinor < 0) {
      throw new Error("Captured session payments must be non-negative safe integers in the session currency.");
    }
    captured = addMoney(captured, payment.capturedAmount);
  }
  const outstanding = money(Math.max(totalDue.amountMinor - captured.amountMinor, 0), totalDue.currency);
  const overpayment = money(Math.max(captured.amountMinor - totalDue.amountMinor, 0), totalDue.currency);
  return Object.freeze({ captured, outstanding, overpayment });
}

export function assertServiceSessionSettled(
  totalDue: Money,
  payments: readonly SessionPayment[],
): void {
  const balance = calculateSessionPaymentBalance(totalDue, payments);
  if (balance.outstanding.amountMinor > 0) throw new Error("Service session cannot be settled while an amount remains outstanding.");
  if (balance.overpayment.amountMinor > 0) throw new Error("Service session has an overpayment that must be resolved before settlement.");
}

export function transitionServiceSession(
  session: ServiceSessionDraft,
  next: ServiceSessionStatus,
  totalDue?: Money,
  payments: readonly SessionPayment[] = [],
): ServiceSessionDraft {
  const errors = validateServiceSession(session);
  if (errors.length) throw new Error(errors.join(" "));
  if (!canTransitionServiceSession(session.status, next)) throw new Error("Service session transition is not permitted.");
  if (next === "SETTLED") {
    if (!totalDue) throw new Error("A total due is required before settling a service session.");
    assertServiceSessionSettled(totalDue, payments);
  }
  return Object.freeze({ ...session, status: next });
}
