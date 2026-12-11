import { Money, addMoney, money, subtractMoney } from "../commerce/money";

export type CashReconciliation = Readonly<{
  currency: string;
  openingFloat: Money;
  cashReceipts: Money;
  cashRefunds: Money;
  cashPaidOut: Money;
  countedCash: Money;
}>;
export type CashReconciliationResult = Readonly<{
  expectedCash: Money;
  countedCash: Money;
  variance: Money;
  requiresApproval: boolean;
}>;

export function reconcileCash(
  input: CashReconciliation,
  approvalThresholdMinor: number,
): CashReconciliationResult {
  const currency = input.currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error("Cash reconciliation currency must be a three-letter code.");
  if (!Number.isSafeInteger(approvalThresholdMinor) || approvalThresholdMinor < 0) {
    throw new Error("Approval threshold must be a non-negative safe integer in minor units.");
  }
  const amounts = [input.openingFloat, input.cashReceipts, input.cashRefunds, input.cashPaidOut, input.countedCash];
  if (amounts.some((amount) => amount.currency !== currency)) throw new Error("All cash reconciliation amounts must use the same currency.");
  if (amounts.some((amount) => !Number.isSafeInteger(amount.amountMinor) || amount.amountMinor < 0)) {
    throw new Error("Cash reconciliation amounts must be non-negative safe integers.");
  }
  const expectedCash = subtractMoney(
    addMoney(addMoney(input.openingFloat, input.cashReceipts), money(0, currency)),
    addMoney(input.cashRefunds, input.cashPaidOut),
  );
  if (expectedCash.amountMinor < 0) throw new Error("Expected cash cannot be negative; investigate payouts and receipts before reconciliation.");
  const variance = subtractMoney(input.countedCash, expectedCash);
  return Object.freeze({
    expectedCash, countedCash: input.countedCash, variance,
    requiresApproval: Math.abs(variance.amountMinor) > approvalThresholdMinor,
  });
}
