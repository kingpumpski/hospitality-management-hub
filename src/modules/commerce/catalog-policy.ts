import { Money } from "./money";

export type CatalogItemKind = "PRODUCT" | "SERVICE" | "RECIPE";
export type CatalogItemInput = Readonly<{
  sku: string;
  name: string;
  kind: CatalogItemKind;
  unit: string;
  active: boolean;
}>;
export type CatalogPrice = Readonly<{
  itemId: string;
  amount: Money;
  validFrom: string;
  validUntil?: string | null;
}>;

export function normalizeSku(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, "-");
}

export function validateCatalogItem(input: CatalogItemInput): string[] {
  const errors: string[] = [];
  if (!normalizeSku(input.sku) || normalizeSku(input.sku).length > 64) errors.push("SKU is required and must not exceed 64 characters.");
  if (!input.name.trim() || input.name.trim().length > 160) errors.push("Name is required and must not exceed 160 characters.");
  if (!input.unit.trim() || input.unit.trim().length > 24) errors.push("Unit is required and must not exceed 24 characters.");
  if (!["PRODUCT", "SERVICE", "RECIPE"].includes(input.kind)) errors.push("Catalog item kind is invalid.");
  return errors;
}

export function validateCatalogPrices(prices: readonly CatalogPrice[]): string[] {
  const errors: string[] = [];
  const byItem = new Map<string, CatalogPrice[]>();
  for (const price of prices) {
    const start = Date.parse(price.validFrom);
    const end = price.validUntil ? Date.parse(price.validUntil) : Number.POSITIVE_INFINITY;
    if (!price.itemId.trim()) errors.push("Every price must reference a catalog item.");
    if (!Number.isFinite(start) || (price.validUntil && !Number.isFinite(end)) || end <= start) {
      errors.push(`Price for ${price.itemId || "unknown item"} has an invalid effective period.`);
    }
    if (price.amount.amountMinor < 0) errors.push("Catalog prices cannot be negative.");
    const list = byItem.get(price.itemId) ?? [];
    list.push(price);
    byItem.set(price.itemId, list);
  }
  for (const [itemId, list] of byItem) {
    const sorted = [...list].sort((a, b) => Date.parse(a.validFrom) - Date.parse(b.validFrom));
    for (let index = 1; index < sorted.length; index += 1) {
      const previousEnd = sorted[index - 1].validUntil ? Date.parse(sorted[index - 1].validUntil!) : Number.POSITIVE_INFINITY;
      const currentStart = Date.parse(sorted[index].validFrom);
      if (Number.isFinite(previousEnd) && currentStart < previousEnd) {
        errors.push(`Price periods overlap for catalog item ${itemId}.`);
      } else if (!Number.isFinite(previousEnd)) {
        errors.push(`An open-ended price period must be the final period for catalog item ${itemId}.`);
      }
    }
  }
  return [...new Set(errors)];
}
