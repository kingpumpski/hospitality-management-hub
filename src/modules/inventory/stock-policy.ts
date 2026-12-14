export type StockMovementKind = "RECEIPT" | "ISSUE" | "ADJUSTMENT_IN" | "ADJUSTMENT_OUT";
export type StockMovementInput = Readonly<{
  itemId: string;
  locationId: string;
  kind: StockMovementKind;
  /** Quantity in thousandths: 1.000 unit is represented as 1000. */
  quantityMilli: number;
  unitCostMinor?: number;
  reference: string;
}>;
export type StockBalance = Readonly<{ itemId: string; locationId: string; quantityMilli: number }>;

export function validateStockMovement(input: StockMovementInput): string[] {
  const errors: string[] = [];
  if (typeof input.itemId !== "string" || !input.itemId.trim()) errors.push("Stock movement requires an item.");
  if (typeof input.locationId !== "string" || !input.locationId.trim()) errors.push("Stock movement requires a stock location.");
  if (typeof input.reference !== "string" || !input.reference.trim()) errors.push("Stock movement requires a source reference.");
  if (!Number.isSafeInteger(input.quantityMilli) || input.quantityMilli <= 0) errors.push("Stock movement quantity must be a positive integer in thousandths.");
  if (input.unitCostMinor !== undefined && (!Number.isSafeInteger(input.unitCostMinor) || input.unitCostMinor < 0)) {
    errors.push("Unit cost must be a non-negative integer in minor currency units.");
  }
  if (!["RECEIPT", "ISSUE", "ADJUSTMENT_IN", "ADJUSTMENT_OUT"].includes(input.kind)) errors.push("Stock movement kind is invalid.");
  return errors;
}

export function signedStockDelta(kind: StockMovementKind, quantityMilli: number): number {
  if (!Number.isSafeInteger(quantityMilli) || quantityMilli <= 0) throw new Error("Quantity must be a positive integer in thousandths.");
  return kind === "RECEIPT" || kind === "ADJUSTMENT_IN" ? quantityMilli : -quantityMilli;
}

export function applyStockDelta(currentQuantityMilli: number, deltaMilli: number, allowNegative = false): number {
  if (!Number.isSafeInteger(currentQuantityMilli) || !Number.isSafeInteger(deltaMilli)) {
    throw new Error("Stock quantities must be safe integers in thousandths.");
  }
  const next = currentQuantityMilli + deltaMilli;
  if (!Number.isSafeInteger(next)) throw new Error("Stock quantity exceeded the safe integer range.");
  if (!allowNegative && next < 0) throw new Error("Insufficient stock for this movement.");
  return next;
}

export function transferStock(
  sourceQuantityMilli: number,
  destinationQuantityMilli: number,
  quantityMilli: number,
): Readonly<{ source: number; destination: number }> {
  if (!Number.isSafeInteger(quantityMilli) || quantityMilli <= 0) throw new Error("Transfer quantity must be a positive integer in thousandths.");
  if (!Number.isSafeInteger(sourceQuantityMilli) || sourceQuantityMilli < 0) throw new Error("Source stock must be a non-negative safe integer.");
  if (!Number.isSafeInteger(destinationQuantityMilli) || destinationQuantityMilli < 0) throw new Error("Destination stock must be a non-negative safe integer.");
  if (sourceQuantityMilli < quantityMilli) throw new Error("Insufficient source stock for transfer.");
  return {
    source: applyStockDelta(sourceQuantityMilli, -quantityMilli),
    destination: applyStockDelta(destinationQuantityMilli, quantityMilli),
  };
}
