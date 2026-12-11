import { Money, money } from "../commerce/money";

const QUANTITY_SCALE = 1_000;
function assertQuantity(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value <= 0) throw new Error(`${label} must be a positive safe integer in thousandths.`);
}
function assertUnitCost(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`${label} must be a non-negative safe integer in minor currency units.`);
}
function roundedDivide(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= BigInt(0)) throw new Error("Cost denominator must be positive.");
  return (numerator + denominator / BigInt(2)) / denominator;
}
function safeNumber(value: bigint, label: string): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new Error(`${label} exceeded the safe integer range.`);
  }
  return Number(value);
}

/** Extend a unit cost over a quantity in thousandths, rounding half up to minor units. */
export function extendStockCost(quantityMilli: number, unitCostMinor: number): number {
  assertQuantity(quantityMilli, "Quantity");
  assertUnitCost(unitCostMinor, "Unit cost");
  return safeNumber(roundedDivide(BigInt(quantityMilli) * BigInt(unitCostMinor), BigInt(QUANTITY_SCALE)), "Extended stock cost");
}

export function calculateInventoryValue(
  quantityMilli: number,
  averageUnitCostMinor: number,
  currency: string,
): Money {
  if (!Number.isSafeInteger(quantityMilli) || quantityMilli < 0) throw new Error("Stock quantity must be a non-negative safe integer in thousandths.");
  assertUnitCost(averageUnitCostMinor, "Average unit cost");
  return money(quantityMilli === 0 ? 0 : extendStockCost(quantityMilli, averageUnitCostMinor), currency);
}

/** Moving weighted-average cost after a receipt; both quantities use thousandths. */
export function weightedAverageUnitCost(input: {
  existingQuantityMilli: number;
  existingUnitCostMinor: number;
  receiptQuantityMilli: number;
  receiptUnitCostMinor: number;
}): number {
  if (!Number.isSafeInteger(input.existingQuantityMilli) || input.existingQuantityMilli < 0) {
    throw new Error("Existing quantity must be a non-negative safe integer in thousandths.");
  }
  assertUnitCost(input.existingUnitCostMinor, "Existing unit cost");
  assertQuantity(input.receiptQuantityMilli, "Receipt quantity");
  assertUnitCost(input.receiptUnitCostMinor, "Receipt unit cost");
  const totalQuantity = BigInt(input.existingQuantityMilli) + BigInt(input.receiptQuantityMilli);
  const totalCost = BigInt(input.existingQuantityMilli) * BigInt(input.existingUnitCostMinor)
    + BigInt(input.receiptQuantityMilli) * BigInt(input.receiptUnitCostMinor);
  return safeNumber(roundedDivide(totalCost, totalQuantity), "Weighted-average unit cost");
}

export type FifoCostLayer = Readonly<{
  id: string;
  quantityMilli: number;
  unitCost: Money;
  receivedAt: string;
}>;
export type FifoConsumption = Readonly<{
  cost: Money;
  consumed: readonly Readonly<{ layerId: string; quantityMilli: number; extendedCostMinor: number }>[];
  remainingLayers: readonly FifoCostLayer[];
}>;

/** Deterministic FIFO preview. A transaction must lock layers and persist consumption atomically. */
export function consumeFifoLayers(
  layers: readonly FifoCostLayer[],
  requestedQuantityMilli: number,
): FifoConsumption {
  assertQuantity(requestedQuantityMilli, "Requested FIFO quantity");
  if (layers.length === 0) throw new Error("FIFO consumption requires at least one cost layer.");
  const currency = layers[0].unitCost.currency;
  const ids = new Set<string>();
  const sorted = [...layers].sort((a, b) => Date.parse(a.receivedAt) - Date.parse(b.receivedAt) || a.id.localeCompare(b.id));
  for (const layer of sorted) {
    if (!layer.id.trim() || ids.has(layer.id)) throw new Error("FIFO layer identifiers must be non-empty and unique.");
    ids.add(layer.id);
    if (!Number.isSafeInteger(layer.quantityMilli) || layer.quantityMilli <= 0) throw new Error("FIFO layer quantity must be a positive safe integer in thousandths.");
    if (!Number.isFinite(Date.parse(layer.receivedAt)) || !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(layer.receivedAt)) {
      throw new Error("FIFO layer receipt time must be a valid ISO timestamp with an explicit timezone.");
    }
    if (layer.unitCost.currency !== currency) throw new Error("FIFO layers must use one currency.");
    assertUnitCost(layer.unitCost.amountMinor, "FIFO unit cost");
  }
  const available = sorted.reduce((total, layer) => total + BigInt(layer.quantityMilli), BigInt(0));
  if (available < BigInt(requestedQuantityMilli)) throw new Error("Insufficient FIFO layer quantity.");
  let remainingToConsume = requestedQuantityMilli;
  let totalCost = BigInt(0);
  const consumed: { layerId: string; quantityMilli: number; extendedCostMinor: number }[] = [];
  const remainingLayers: FifoCostLayer[] = [];
  for (const layer of sorted) {
    if (remainingToConsume === 0) {
      remainingLayers.push(layer);
      continue;
    }
    const take = Math.min(layer.quantityMilli, remainingToConsume);
    const cost = extendStockCost(take, layer.unitCost.amountMinor);
    consumed.push({ layerId: layer.id, quantityMilli: take, extendedCostMinor: cost });
    totalCost += BigInt(cost);
    remainingToConsume -= take;
    if (take < layer.quantityMilli) remainingLayers.push(Object.freeze({ ...layer, quantityMilli: layer.quantityMilli - take }));
  }
  return Object.freeze({
    cost: money(safeNumber(totalCost, "FIFO consumption cost"), currency),
    consumed: Object.freeze(consumed),
    remainingLayers: Object.freeze(remainingLayers),
  });
}

export type RecipeIngredient = Readonly<{
  ingredientId: string;
  quantityMilli: number;
  unitCost: Money;
}>;
export type RecipeCost = Readonly<{
  batchCost: Money;
  outputQuantityMilli: number;
  costPerOutputUnit: Money;
}>;

/** Cost a recipe batch and normalize its cost to one whole output unit (1000 thousandths). */
export function calculateRecipeCost(
  ingredients: readonly RecipeIngredient[],
  outputQuantityMilli: number,
): RecipeCost {
  assertQuantity(outputQuantityMilli, "Recipe output quantity");
  if (ingredients.length === 0) throw new Error("Recipe must contain at least one ingredient.");
  const currency = ingredients[0].unitCost.currency;
  let batchCostMinor = BigInt(0);
  for (const [index, ingredient] of ingredients.entries()) {
    if (!ingredient.ingredientId.trim()) throw new Error(`Ingredient ${index + 1} requires an identifier.`);
    assertQuantity(ingredient.quantityMilli, `Ingredient ${index + 1} quantity`);
    if (ingredient.unitCost.currency !== currency) throw new Error("All recipe ingredients must use the same currency.");
    assertUnitCost(ingredient.unitCost.amountMinor, `Ingredient ${index + 1} unit cost`);
    batchCostMinor += BigInt(extendStockCost(ingredient.quantityMilli, ingredient.unitCost.amountMinor));
  }
  const batchCost = money(safeNumber(batchCostMinor, "Recipe batch cost"), currency);
  const perUnit = roundedDivide(batchCostMinor * BigInt(QUANTITY_SCALE), BigInt(outputQuantityMilli));
  return Object.freeze({
    batchCost,
    outputQuantityMilli,
    costPerOutputUnit: money(safeNumber(perUnit, "Recipe unit cost"), currency),
  });
}
