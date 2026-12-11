import { Money, addMoney, money, percentageOfMoney } from "./money";

export type OrderStatus =
  | "DRAFT" | "OPEN" | "SENT_TO_KITCHEN" | "PARTIALLY_FULFILLED"
  | "FULFILLED" | "CANCELLED" | "CLOSED";
export type OrderLine = Readonly<{
  itemId: string;
  description: string;
  /** Quantity in thousandths: 1.000 unit is represented as 1000. */
  quantityMilli: number;
  unitPrice: Money;
  discountBasisPoints?: number;
}>;
export type OrderTotals = Readonly<{ subtotal: Money; discount: Money; tax: Money; total: Money }>;

const QUANTITY_SCALE = 1_000;
const transitions: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  DRAFT: ["OPEN", "CANCELLED"],
  OPEN: ["SENT_TO_KITCHEN", "FULFILLED", "CANCELLED"],
  SENT_TO_KITCHEN: ["PARTIALLY_FULFILLED", "FULFILLED", "CANCELLED"],
  PARTIALLY_FULFILLED: ["FULFILLED"],
  FULFILLED: ["CLOSED"],
  CANCELLED: [],
  CLOSED: [],
};

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  return transitions[from].includes(to);
}

export function validateOrderLines(lines: readonly OrderLine[]): string[] {
  const errors: string[] = [];
  if (lines.length === 0) errors.push("An order must contain at least one line.");
  for (const [index, line] of lines.entries()) {
    if (!line.itemId.trim()) errors.push(`Line ${index + 1}: item is required.`);
    if (!line.description.trim()) errors.push(`Line ${index + 1}: description is required.`);
    if (!Number.isSafeInteger(line.quantityMilli) || line.quantityMilli <= 0) errors.push(`Line ${index + 1}: quantity must be a positive integer in thousandths.`);
    if (line.unitPrice.amountMinor < 0) errors.push(`Line ${index + 1}: unit price cannot be negative.`);
    if (line.discountBasisPoints !== undefined &&
      (!Number.isSafeInteger(line.discountBasisPoints) || line.discountBasisPoints < 0 || line.discountBasisPoints > 10_000)) {
      errors.push(`Line ${index + 1}: discount must be between 0 and 10000 basis points.`);
    }
  }
  if (lines.length > 0 && lines.some((line) => line.unitPrice.currency !== lines[0].unitPrice.currency)) {
    errors.push("All order lines must use the same currency.");
  }
  return errors;
}

function lineAmountMinor(unitAmountMinor: number, quantityMilli: number): number {
  const product = unitAmountMinor * quantityMilli;
  if (!Number.isSafeInteger(product)) throw new Error("Order line calculation exceeded the safe integer range.");
  const rounded = Math.floor((product + QUANTITY_SCALE / 2) / QUANTITY_SCALE);
  if (!Number.isSafeInteger(rounded)) throw new Error("Order line total exceeded the safe integer range.");
  return rounded;
}

export function calculateOrderTotals(lines: readonly OrderLine[], taxBasisPoints: number): OrderTotals {
  const validation = validateOrderLines(lines);
  if (validation.length) throw new Error(validation.join(" "));
  if (!Number.isSafeInteger(taxBasisPoints) || taxBasisPoints < 0 || taxBasisPoints > 10_000) {
    throw new Error("Tax rate must be between 0 and 10000 basis points.");
  }
  const currency = lines[0].unitPrice.currency;
  let subtotal = money(0, currency);
  let discount = money(0, currency);
  for (const line of lines) {
    const lineSubtotal = money(lineAmountMinor(line.unitPrice.amountMinor, line.quantityMilli), currency);
    subtotal = addMoney(subtotal, lineSubtotal);
    discount = addMoney(discount, percentageOfMoney(lineSubtotal, line.discountBasisPoints ?? 0));
  }
  const taxable = money(subtotal.amountMinor - discount.amountMinor, currency);
  const tax = percentageOfMoney(taxable, taxBasisPoints);
  return { subtotal, discount, tax, total: addMoney(taxable, tax) };
}

export function getAllowedOrderTransitions(status: OrderStatus): readonly OrderStatus[] {
  return transitions[status];
}
