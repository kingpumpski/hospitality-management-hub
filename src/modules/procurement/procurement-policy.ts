import { Money, money } from "../commerce/money";

export type PurchaseOrderStatus = "DRAFT" | "APPROVED" | "PARTIALLY_RECEIVED" | "RECEIVED" | "CANCELLED";
export type PurchaseOrderLine = Readonly<{
  id: string; itemId: string; quantityMilli: number; unitPrice: Money;
  overReceiptToleranceBasisPoints?: number;
}>;
export type PurchaseOrder = Readonly<{
  id: string; organizationId: string; propertyId: string; supplierId: string;
  currency: string; status: PurchaseOrderStatus; lines: readonly PurchaseOrderLine[];
}>;
export type GoodsReceiptLine = Readonly<{ purchaseOrderLineId: string; quantityMilli: number }>;
export type InvoiceMatchLine = Readonly<{
  purchaseOrderLineId: string; quantityMilli: number; unitPrice: Money;
}>;
export type SupplierInvoice = Readonly<{
  id: string; supplierId: string; currency: string; lines: readonly InvoiceMatchLine[];
}>;

function positiveQuantity(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}
function safeMinor(value: bigint, label: string): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(0)) throw new Error(`${label} exceeded the safe integer range.`);
  return Number(value);
}
function extendedAmount(quantityMilli: number, unitPriceMinor: number): number {
  if (!positiveQuantity(quantityMilli) || !Number.isSafeInteger(unitPriceMinor) || unitPriceMinor < 0) {
    throw new Error("Invoice quantity and unit price are invalid.");
  }
  const numerator = BigInt(quantityMilli) * BigInt(unitPriceMinor);
  return safeMinor((numerator + BigInt(500)) / BigInt(1000), "Invoice line amount");
}
function maximumReceivable(line: PurchaseOrderLine): number {
  const tolerance = line.overReceiptToleranceBasisPoints ?? 0;
  if (!Number.isSafeInteger(tolerance) || tolerance < 0 || tolerance > 10_000) {
    throw new Error("Over-receipt tolerance must be between 0 and 10000 basis points.");
  }
  return safeMinor((BigInt(line.quantityMilli) * BigInt(10_000 + tolerance)) / BigInt(10_000), "Maximum receivable quantity");
}

export function validatePurchaseOrder(order: PurchaseOrder): string[] {
  const errors: string[] = [];
  if (![order.id, order.organizationId, order.propertyId, order.supplierId].every((value) => value.trim())) {
    errors.push("Purchase order, organization, property and supplier identifiers are required.");
  }
  const currency = order.currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) errors.push("Purchase order currency must be a three-letter code.");
  if (order.lines.length === 0) errors.push("A purchase order must contain at least one line.");
  if (!["DRAFT", "APPROVED", "PARTIALLY_RECEIVED", "RECEIVED", "CANCELLED"].includes(order.status)) errors.push("Purchase order status is invalid.");
  const ids = new Set<string>();
  for (const [index, line] of order.lines.entries()) {
    if (!line.id.trim() || !line.itemId.trim() || ids.has(line.id)) errors.push(`Purchase order line ${index + 1}: line and item identifiers must be present and line identifiers unique.`);
    ids.add(line.id);
    if (!positiveQuantity(line.quantityMilli)) errors.push(`Purchase order line ${index + 1}: quantity must be a positive integer in thousandths.`);
    if (line.unitPrice.currency !== currency || !Number.isSafeInteger(line.unitPrice.amountMinor) || line.unitPrice.amountMinor < 0) {
      errors.push(`Purchase order line ${index + 1}: unit price must be a non-negative safe integer in the order currency.`);
    }
    try { maximumReceivable(line); } catch (error) { errors.push(`Purchase order line ${index + 1}: ${(error as Error).message}`); }
  }
  return errors;
}

export function approvePurchaseOrder(order: PurchaseOrder): PurchaseOrder {
  const errors = validatePurchaseOrder(order);
  if (errors.length) throw new Error(errors.join(" "));
  if (order.status !== "DRAFT") throw new Error("Only a draft purchase order can be approved.");
  return Object.freeze({ ...order, status: "APPROVED" });
}

export function recordGoodsReceipt(
  order: PurchaseOrder,
  previouslyReceived: Readonly<Record<string, number>>,
  receiptLines: readonly GoodsReceiptLine[],
): Readonly<{ receivedQuantities: Readonly<Record<string, number>>; status: PurchaseOrderStatus }> {
  const errors = validatePurchaseOrder(order);
  if (errors.length) throw new Error(errors.join(" "));
  if (!["APPROVED", "PARTIALLY_RECEIVED"].includes(order.status)) throw new Error("Goods can be received only against an approved, not fully received purchase order.");
  if (receiptLines.length === 0) throw new Error("A goods receipt must contain at least one line.");
  const orderLines = new Map(order.lines.map((line) => [line.id, line]));
  const next: Record<string, number> = { ...previouslyReceived };
  for (const [lineId, quantity] of Object.entries(previouslyReceived)) {
    const line = orderLines.get(lineId);
    if (!line || !Number.isSafeInteger(quantity) || quantity < 0 || quantity > maximumReceivable(line)) {
      throw new Error("Previously received quantities contain an unknown or invalid purchase order line.");
    }
  }
  const seen = new Set<string>();
  for (const [index, receipt] of receiptLines.entries()) {
    const line = orderLines.get(receipt.purchaseOrderLineId);
    if (!line) throw new Error(`Receipt line ${index + 1}: purchase order line does not exist.`);
    if (seen.has(receipt.purchaseOrderLineId)) throw new Error("A goods receipt may include each purchase order line only once.");
    seen.add(receipt.purchaseOrderLineId);
    if (!positiveQuantity(receipt.quantityMilli)) throw new Error("Receipt quantity must be a positive integer in thousandths.");
    const current = next[line.id] ?? 0;
    if (!Number.isSafeInteger(current) || current < 0) throw new Error("Previously received quantity is invalid.");
    const updated = current + receipt.quantityMilli;
    if (!Number.isSafeInteger(updated) || updated > maximumReceivable(line)) {
      throw new Error(`Receipt exceeds the permitted quantity for purchase order line ${line.id}.`);
    }
    next[line.id] = updated;
  }
  const fullyReceived = order.lines.every((line) => (next[line.id] ?? 0) >= line.quantityMilli);
  return Object.freeze({
    receivedQuantities: Object.freeze(next),
    status: fullyReceived ? "RECEIVED" : "PARTIALLY_RECEIVED",
  });
}

function withinPriceTolerance(orderedMinor: number, invoicedMinor: number, toleranceBasisPoints: number): boolean {
  if (!Number.isSafeInteger(toleranceBasisPoints) || toleranceBasisPoints < 0 || toleranceBasisPoints > 10_000) {
    throw new Error("Invoice price tolerance must be between 0 and 10000 basis points.");
  }
  if (orderedMinor === 0) return invoicedMinor === 0;
  const difference = BigInt(Math.abs(invoicedMinor - orderedMinor)) * BigInt(10_000);
  return difference <= BigInt(orderedMinor) * BigInt(toleranceBasisPoints);
}

/** Three-way match: supplier invoice quantity cannot exceed received quantity and price variance is bounded. */
export function matchSupplierInvoice(
  order: PurchaseOrder,
  invoice: SupplierInvoice,
  receivedQuantities: Readonly<Record<string, number>>,
  previouslyInvoicedQuantities: Readonly<Record<string, number>>,
  priceToleranceBasisPoints: number,
): Readonly<{ total: Money; matchedQuantities: Readonly<Record<string, number>> }> {
  const errors = validatePurchaseOrder(order);
  if (errors.length) throw new Error(errors.join(" "));
  if (!["APPROVED", "PARTIALLY_RECEIVED", "RECEIVED"].includes(order.status)) throw new Error("Supplier invoices require an approved purchase order.");
  if (!invoice.id.trim() || !invoice.supplierId.trim() || invoice.supplierId !== order.supplierId) {
    throw new Error("Supplier invoice must identify the same supplier as the purchase order.");
  }
  if (invoice.currency !== order.currency) throw new Error("Supplier invoice and purchase order currencies must match.");
  if (invoice.lines.length === 0) throw new Error("Supplier invoice must contain at least one line.");
  if (!Number.isSafeInteger(priceToleranceBasisPoints) || priceToleranceBasisPoints < 0 || priceToleranceBasisPoints > 10_000) {
    throw new Error("Invoice price tolerance must be between 0 and 10000 basis points.");
  }
  const orderLines = new Map(order.lines.map((line) => [line.id, line]));
  const matched: Record<string, number> = { ...previouslyInvoicedQuantities };
  for (const [lineId, quantity] of Object.entries(previouslyInvoicedQuantities)) {
    const line = orderLines.get(lineId);
    const received = receivedQuantities[lineId] ?? 0;
    if (!line || !Number.isSafeInteger(quantity) || quantity < 0 || !Number.isSafeInteger(received) || received < 0 || quantity > received) {
      throw new Error("Previously invoiced quantities contain an unknown or invalid purchase order line.");
    }
  }
  const seen = new Set<string>();
  let totalMinor = BigInt(0);
  for (const [index, invoiceLine] of invoice.lines.entries()) {
    const line = orderLines.get(invoiceLine.purchaseOrderLineId);
    if (!line) throw new Error(`Invoice line ${index + 1}: purchase order line does not exist.`);
    if (seen.has(invoiceLine.purchaseOrderLineId)) throw new Error("A supplier invoice may include each purchase order line only once.");
    seen.add(invoiceLine.purchaseOrderLineId);
    if (!positiveQuantity(invoiceLine.quantityMilli)) throw new Error("Invoice quantity must be a positive integer in thousandths.");
    if (invoiceLine.unitPrice.currency !== order.currency || !Number.isSafeInteger(invoiceLine.unitPrice.amountMinor) || invoiceLine.unitPrice.amountMinor < 0) {
      throw new Error("Invoice unit price must be a non-negative safe integer in the purchase order currency.");
    }
    if (!withinPriceTolerance(line.unitPrice.amountMinor, invoiceLine.unitPrice.amountMinor, priceToleranceBasisPoints)) {
      throw new Error(`Invoice price variance exceeds tolerance for purchase order line ${line.id}.`);
    }
    const received = receivedQuantities[line.id] ?? 0;
    const invoiced = matched[line.id] ?? 0;
    if (!Number.isSafeInteger(received) || received < 0 || !Number.isSafeInteger(invoiced) || invoiced < 0 || invoiced > received) {
      throw new Error(`Received or previously invoiced quantity is invalid for purchase order line ${line.id}.`);
    }
    const remainingReceivable = received - invoiced;
    if (invoiceLine.quantityMilli > remainingReceivable) {
      throw new Error(`Invoice quantity exceeds uninvoiced received quantity for purchase order line ${line.id}.`);
    }
    matched[line.id] = invoiced + invoiceLine.quantityMilli;
    totalMinor += BigInt(extendedAmount(invoiceLine.quantityMilli, invoiceLine.unitPrice.amountMinor));
  }
  return Object.freeze({
    total: money(safeMinor(totalMinor, "Supplier invoice total"), order.currency),
    matchedQuantities: Object.freeze(matched),
  });
}
