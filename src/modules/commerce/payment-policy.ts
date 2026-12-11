import { Money, addMoney, money, subtractMoney } from "./money";

export type PaymentStatus =
  | "PENDING" | "REQUIRES_ACTION" | "AUTHORIZED" | "PARTIALLY_CAPTURED"
  | "CAPTURED" | "PARTIALLY_REFUNDED" | "REFUNDED" | "FAILED" | "CANCELLED";

export type PaymentSnapshot = Readonly<{
  id: string;
  orderId: string;
  requestedAmount: Money;
  authorizedAmount: Money;
  capturedAmount: Money;
  refundedAmount: Money;
  status: PaymentStatus;
}>;

export type PaymentTransition = Readonly<{ from: PaymentStatus; to: PaymentStatus }>;

const transitions: Readonly<Record<PaymentStatus, readonly PaymentStatus[]>> = {
  PENDING: ["REQUIRES_ACTION", "AUTHORIZED", "FAILED", "CANCELLED"],
  REQUIRES_ACTION: ["AUTHORIZED", "FAILED", "CANCELLED"],
  AUTHORIZED: ["PARTIALLY_CAPTURED", "CAPTURED", "CANCELLED"],
  PARTIALLY_CAPTURED: ["CAPTURED"],
  CAPTURED: ["PARTIALLY_REFUNDED", "REFUNDED"],
  PARTIALLY_REFUNDED: ["REFUNDED"],
  REFUNDED: [],
  FAILED: [],
  CANCELLED: [],
};

export function canTransitionPayment(from: PaymentStatus, to: PaymentStatus): boolean {
  return transitions[from].includes(to);
}

export function getAllowedPaymentTransitions(status: PaymentStatus): readonly PaymentStatus[] {
  return transitions[status];
}

export function createPayment(input: {
  id: string; orderId: string; requestedAmount: Money;
}): PaymentSnapshot {
  if (!input.id.trim() || !input.orderId.trim()) throw new Error("Payment and order identifiers are required.");
  if (!Number.isSafeInteger(input.requestedAmount.amountMinor) || input.requestedAmount.amountMinor <= 0) {
    throw new Error("Requested payment amount must be a positive safe integer.");
  }
  const zero = money(0, input.requestedAmount.currency);
  return Object.freeze({
    id: input.id, orderId: input.orderId, requestedAmount: input.requestedAmount,
    authorizedAmount: zero, capturedAmount: zero, refundedAmount: zero, status: "PENDING",
  });
}

export function validatePaymentSnapshot(payment: PaymentSnapshot): string[] {
  const errors: string[] = [];
  const amounts = [payment.requestedAmount, payment.authorizedAmount, payment.capturedAmount, payment.refundedAmount];
  if (amounts.some((amount) => amount.currency !== payment.requestedAmount.currency)) {
    errors.push("All payment amounts must use the requested payment currency.");
    return errors;
  }
  if (!payment.id.trim() || !payment.orderId.trim()) errors.push("Payment and order identifiers are required.");
  if (amounts.some((amount) => !Number.isSafeInteger(amount.amountMinor) || amount.amountMinor < 0)) {
    errors.push("Payment amounts must be non-negative safe integers.");
    return errors;
  }
  if (payment.requestedAmount.amountMinor <= 0) errors.push("Requested payment amount must be positive.");
  if (payment.authorizedAmount.amountMinor > payment.requestedAmount.amountMinor) errors.push("Authorized amount cannot exceed requested amount.");
  if (payment.capturedAmount.amountMinor > payment.authorizedAmount.amountMinor) errors.push("Captured amount cannot exceed authorized amount.");
  if (payment.refundedAmount.amountMinor > payment.capturedAmount.amountMinor) errors.push("Refunded amount cannot exceed captured amount.");
  if (["PENDING", "REQUIRES_ACTION", "FAILED", "CANCELLED"].includes(payment.status) &&
      (payment.authorizedAmount.amountMinor !== 0 || payment.capturedAmount.amountMinor !== 0 || payment.refundedAmount.amountMinor !== 0)) {
    errors.push("Unapproved terminal or pending payment states cannot contain authorized, captured or refunded amounts.");
  }
  if (payment.status === "AUTHORIZED" && (payment.authorizedAmount.amountMinor <= 0 || payment.capturedAmount.amountMinor !== 0)) {
    errors.push("AUTHORIZED requires a positive authorization and no capture.");
  }
  if (payment.status === "PARTIALLY_CAPTURED" &&
      (payment.capturedAmount.amountMinor <= 0 || payment.capturedAmount.amountMinor >= payment.authorizedAmount.amountMinor)) {
    errors.push("PARTIALLY_CAPTURED requires a positive capture below the authorized amount.");
  }
  if (["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"].includes(payment.status) &&
      payment.capturedAmount.amountMinor <= 0) errors.push("Captured and refunded states require a positive captured amount.");
  if (payment.status === "CAPTURED" && payment.capturedAmount.amountMinor !== payment.authorizedAmount.amountMinor) {
    errors.push("CAPTURED requires the full authorized amount to be captured.");
  }
  if (payment.status === "PARTIALLY_REFUNDED" &&
      (payment.refundedAmount.amountMinor <= 0 || payment.refundedAmount.amountMinor >= payment.capturedAmount.amountMinor)) {
    errors.push("PARTIALLY_REFUNDED requires a positive refund below the captured amount.");
  }
  if (payment.status === "REFUNDED" && payment.refundedAmount.amountMinor !== payment.capturedAmount.amountMinor) {
    errors.push("REFUNDED requires the full captured amount to be refunded.");
  }
  return errors;
}

function assertValid(payment: PaymentSnapshot): void {
  const errors = validatePaymentSnapshot(payment);
  if (errors.length) throw new Error(errors.join(" "));
}

export function authorizePayment(payment: PaymentSnapshot, amount: Money): PaymentSnapshot {
  assertValid(payment);
  if (!["PENDING", "REQUIRES_ACTION"].includes(payment.status)) throw new Error("Payment cannot be authorized from its current state.");
  if (amount.currency !== payment.requestedAmount.currency || amount.amountMinor <= 0 ||
      amount.amountMinor > payment.requestedAmount.amountMinor) throw new Error("Authorization must be positive, use the payment currency and not exceed the requested amount.");
  const next = Object.freeze({ ...payment, authorizedAmount: amount, status: "AUTHORIZED" as const });
  assertValid(next);
  return next;
}

export function markPaymentRequiresAction(payment: PaymentSnapshot): PaymentSnapshot {
  assertValid(payment);
  if (!canTransitionPayment(payment.status, "REQUIRES_ACTION")) throw new Error("Payment cannot require action from its current state.");
  return Object.freeze({ ...payment, status: "REQUIRES_ACTION" });
}

export function markPaymentFailed(payment: PaymentSnapshot): PaymentSnapshot {
  assertValid(payment);
  if (!canTransitionPayment(payment.status, "FAILED")) throw new Error("Payment cannot fail from its current state.");
  return Object.freeze({ ...payment, status: "FAILED" });
}

export function cancelPayment(payment: PaymentSnapshot): PaymentSnapshot {
  assertValid(payment);
  if (!canTransitionPayment(payment.status, "CANCELLED")) throw new Error("Payment cannot be cancelled from its current state.");
  return Object.freeze({ ...payment, status: "CANCELLED" });
}

export function capturePayment(payment: PaymentSnapshot, amount: Money): PaymentSnapshot {
  assertValid(payment);
  if (!["AUTHORIZED", "PARTIALLY_CAPTURED"].includes(payment.status)) throw new Error("Only an authorized payment can be captured.");
  if (amount.currency !== payment.requestedAmount.currency || !Number.isSafeInteger(amount.amountMinor) || amount.amountMinor <= 0) {
    throw new Error("Capture amount must be a positive safe integer in the payment currency.");
  }
  const capturedAmount = addMoney(payment.capturedAmount, amount);
  if (capturedAmount.amountMinor > payment.authorizedAmount.amountMinor) throw new Error("Capture cannot exceed the remaining authorized amount.");
  const status = capturedAmount.amountMinor === payment.authorizedAmount.amountMinor ? "CAPTURED" : "PARTIALLY_CAPTURED";
  const next = Object.freeze({ ...payment, capturedAmount, status });
  assertValid(next);
  return next;
}

export function refundPayment(payment: PaymentSnapshot, amount: Money): PaymentSnapshot {
  assertValid(payment);
  if (!["CAPTURED", "PARTIALLY_REFUNDED"].includes(payment.status)) throw new Error("Only captured, non-fully-refunded payments can be refunded.");
  if (amount.currency !== payment.requestedAmount.currency || !Number.isSafeInteger(amount.amountMinor) || amount.amountMinor <= 0) {
    throw new Error("Refund amount must be a positive safe integer in the payment currency.");
  }
  const refundedAmount = addMoney(payment.refundedAmount, amount);
  if (refundedAmount.amountMinor > payment.capturedAmount.amountMinor) throw new Error("Refund cannot exceed the remaining captured amount.");
  const status = refundedAmount.amountMinor === payment.capturedAmount.amountMinor ? "REFUNDED" : "PARTIALLY_REFUNDED";
  const next = Object.freeze({ ...payment, refundedAmount, status });
  assertValid(next);
  return next;
}

export function remainingAuthorizedAmount(payment: PaymentSnapshot): Money {
  assertValid(payment);
  return subtractMoney(payment.authorizedAmount, payment.capturedAmount);
}

export function refundableAmount(payment: PaymentSnapshot): Money {
  assertValid(payment);
  return subtractMoney(payment.capturedAmount, payment.refundedAmount);
}
