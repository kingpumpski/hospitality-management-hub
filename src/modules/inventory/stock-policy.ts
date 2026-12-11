export type StockMovementKind = "RECEIPT" | "ISSUE" | "ADJUSTMENT_IN" | "ADJUSTMENT_OUT";
export type StockMovementInput = Readonly<{
  itemId: string;
  locationId: string;
  kind: StockMovementKind;
  quantity: number;
  unitCostMinor?: number;
  reference: string;
}>;
export type StockBalance = Readonly<{
  itemId: string;
  locationId: string;
  quantity: number;
}>;

export function validateStockMovement(input: StockMovementInput): string[] {
  const errors: string[] = [];
  if (!input.itemId.trim()) errors.push("Stock movement requires an item.");
  if (!input.locationId.trim()) errors.push("Stock movement requires a stock location.");
  if (!input.reference.trim()) errors.push("Stock movement requires a source reference.");
  if (!Number.isSafeInteger(input.quantity) || input.quantity <= 0) errors.push("Stock movement quantity must be a positive integer.");
  if (input.unitCostMinor !== undefined && (!Number.isSafeInteger(input.unitCostMinor) || input.unitCostMinor < 0)) {
    errors.push("Unit cost must be a non-negative integer in minor currency units.");
  }
  if (!["RECEIPT", "ISSUE", "ADJUSTMENT_IN", "ADJUSTMENT_OUT"].includes(input.kind)) {
    errors.push("Stock movement kind is invalid.");
  }
  return errors;
}

export function signedStockDelta(kind: StockMovementKind, quantity: number): number {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) throw new Error("Quantity must be a positive integer.");
  return kind === "RECEIPT" || kind === "ADJUSTMENT_IN" ? quantity : -quantity;
}

export function applyStockDelta(
  currentQuantity: number,
  delta: number,
  allowNegative = false,
): number {
  if (!Number.isSafeInteger(currentQuantity) || !Number.isSafeInteger(delta)) {
    throw new Error("Stock quantities must be safe integers.");
  }
  const next = currentQuantity + delta;
  if (!Number.isSafeInteger(next)) throw new Error("Stock quantity exceeded the safe integer range.");
  if (!allowNegative && next < 0) throw new Error("Insufficient stock for this movement.");
  return next;
}

export function transferStock(
  sourceQuantity: number,
  destinationQuantity: number,
  quantity: number,
): Readonly<{ source: number; destination: number }> {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) throw new Error("Transfer quantity must be a positive integer.");
  if (sourceQuantity < quantity) throw new Error("Insufficient source stock for transfer.");
  return {
    source: applyStockDelta(sourceQuantity, -quantity),
    destination: applyStockDelta(destinationQuantity, quantity),
  };
}
