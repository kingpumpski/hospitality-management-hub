export type InventoryLotStatus = "AVAILABLE" | "QUARANTINED" | "EXPIRED" | "RECALLED";
export type InventoryLot = Readonly<{
  id: string;
  itemId: string;
  locationId: string;
  quantityMilli: number;
  receivedAt: string;
  expiresAt?: string;
  status: InventoryLotStatus;
}>;
export type LotAllocation = Readonly<{ lotId: string; quantityMilli: number }>;
export type LotAllocationStrategy = "FEFO" | "FIFO";

const instantPattern = /^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,3})?(?:Z|[+-]\\d{2}:\\d{2})$/;
function validInstant(value: string): boolean {
  return instantPattern.test(value) && Number.isFinite(Date.parse(value));
}

/**
 * Builds a deterministic, read-only lot allocation plan.
 * The persistence adapter must lock/re-read lots and commit all deductions atomically.
 */
export function planLotAllocation(
  lots: readonly InventoryLot[],
  itemId: string,
  locationId: string,
  requestedQuantityMilli: number,
  asOf: string,
  strategy: LotAllocationStrategy = "FEFO",
): readonly LotAllocation[] {
  if (!itemId.trim() || !locationId.trim()) throw new Error("Item and stock location are required.");
  if (!Number.isSafeInteger(requestedQuantityMilli) || requestedQuantityMilli <= 0) {
    throw new Error("Requested quantity must be a positive safe integer in thousandths.");
  }
  if (!validInstant(asOf)) throw new Error("Allocation time must be an explicit-timezone ISO instant.");
  if (strategy !== "FEFO" && strategy !== "FIFO") throw new Error("Lot allocation strategy is invalid.");

  const ids = new Set<string>();
  const eligible: InventoryLot[] = [];
  for (const lot of lots) {
    if (!lot.id.trim() || !lot.itemId.trim() || !lot.locationId.trim() || ids.has(lot.id)) {
      throw new Error("Inventory lots require unique, non-empty identifiers and scope.");
    }
    ids.add(lot.id);
    if (!Number.isSafeInteger(lot.quantityMilli) || lot.quantityMilli < 0) {
      throw new Error(`Lot ${lot.id} has an invalid quantity.`);
    }
    if (!validInstant(lot.receivedAt) || (lot.expiresAt !== undefined && !validInstant(lot.expiresAt))) {
      throw new Error(`Lot ${lot.id} has an invalid timestamp.`);
    }
    if (!["AVAILABLE", "QUARANTINED", "EXPIRED", "RECALLED"].includes(lot.status)) {
      throw new Error(`Lot ${lot.id} has an invalid status.`);
    }
    if (lot.itemId !== itemId || lot.locationId !== locationId || lot.status !== "AVAILABLE" || lot.quantityMilli === 0) continue;
    if (lot.expiresAt && Date.parse(lot.expiresAt) <= Date.parse(asOf)) continue;
    eligible.push(lot);
  }

  eligible.sort((a, b) => {
    if (strategy === "FEFO") {
      const aExpiry = a.expiresAt ? Date.parse(a.expiresAt) : Number.MAX_SAFE_INTEGER;
      const bExpiry = b.expiresAt ? Date.parse(b.expiresAt) : Number.MAX_SAFE_INTEGER;
      if (aExpiry !== bExpiry) return aExpiry - bExpiry;
    }
    const received = Date.parse(a.receivedAt) - Date.parse(b.receivedAt);
    return received || a.id.localeCompare(b.id);
  });

  let remaining = requestedQuantityMilli;
  const allocations: LotAllocation[] = [];
  for (const lot of eligible) {
    if (remaining === 0) break;
    const quantityMilli = Math.min(lot.quantityMilli, remaining);
    allocations.push(Object.freeze({ lotId: lot.id, quantityMilli }));
    remaining -= quantityMilli;
  }
  if (remaining > 0) throw new Error("Insufficient eligible lot stock for this allocation.");
  return Object.freeze(allocations);
}
