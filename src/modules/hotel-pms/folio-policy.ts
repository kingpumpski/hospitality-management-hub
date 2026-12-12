import { Money, addMoney, money, subtractMoney } from "../commerce/money";

export type FolioEntryType = "CHARGE" | "PAYMENT" | "CREDIT";
export interface FolioEntry {
  id: string; organizationId: string; propertyId: string; folioId: string;
  guestProfileId: string; sourceType: string; sourceId: string;
  type: FolioEntryType; amount: Money; occurredAt: string; description: string;
}
export interface GuestFolio {
  id: string; organizationId: string; propertyId: string; guestProfileId: string;
  currency: string; status: "OPEN" | "CLOSED"; entries: readonly FolioEntry[];
}
export interface FolioBalance {
  charges: Money; payments: Money; credits: Money; outstanding: Money;
}
const instant = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
export function validateFolio(folio: GuestFolio): string[] {
  const errors: string[] = [];
  if (![folio.id, folio.organizationId, folio.propertyId, folio.guestProfileId].every((v) => v.trim())) errors.push("Folio, organization, property and tenant-owned guest profile identifiers are required.");
  if (!/^[A-Z]{3}$/.test(folio.currency)) errors.push("Folio currency must be a three-letter code.");
  const ids = new Set<string>(), sources = new Set<string>();
  for (const entry of folio.entries) {
    if (![entry.id, entry.organizationId, entry.propertyId, entry.folioId, entry.guestProfileId, entry.sourceType, entry.sourceId, entry.description].every((v) => v.trim())) errors.push("Folio entries require identifiers, source and description.");
    if (ids.has(entry.id)) errors.push("Folio entry identifiers must be unique.");
    ids.add(entry.id);
    const sourceKey = entry.sourceType + ":" + entry.sourceId + ":" + entry.type;
    if (sources.has(sourceKey)) errors.push("Duplicate source entry detected; folio posting must be idempotent.");
    sources.add(sourceKey);
    if (entry.organizationId !== folio.organizationId || entry.propertyId !== folio.propertyId || entry.folioId !== folio.id || entry.guestProfileId !== folio.guestProfileId) errors.push("Every folio entry must match the folio tenant, property and guest scope.");
    if (entry.amount.currency !== folio.currency || !Number.isSafeInteger(entry.amount.amountMinor) || entry.amount.amountMinor <= 0) errors.push("Folio entry amounts must be positive safe integers in the folio currency.");
    if (!instant.test(entry.occurredAt) || !Number.isFinite(Date.parse(entry.occurredAt))) errors.push("Folio entry time must be a valid explicit-timezone ISO timestamp.");
  }
  return errors;
}
export function calculateFolioBalance(folio: GuestFolio): FolioBalance {
  const errors = validateFolio(folio);
  if (errors.length) throw new Error(errors.join(" "));
  const total = (type: FolioEntryType) => folio.entries.filter((e) => e.type === type).reduce((sum, e) => addMoney(sum, e.amount), money(0, folio.currency));
  const charges = total("CHARGE"), payments = total("PAYMENT"), credits = total("CREDIT");
  const outstanding = subtractMoney(subtractMoney(charges, payments), credits);
  return { charges, payments, credits, outstanding };
}
export function postFolioEntry(folio: GuestFolio, entry: FolioEntry): GuestFolio {
  if (folio.status !== "OPEN") throw new Error("Entries can only be posted to an open folio.");
  if (entry.organizationId !== folio.organizationId || entry.propertyId !== folio.propertyId || entry.folioId !== folio.id || entry.guestProfileId !== folio.guestProfileId) throw new Error("Entry tenant, property and guest scope must match the folio.");
  const key = entry.sourceType + ":" + entry.sourceId + ":" + entry.type;
  if (folio.entries.some((existing) => existing.id === entry.id || existing.sourceType + ":" + existing.sourceId + ":" + existing.type === key)) throw new Error("Duplicate folio entry or source; posting is idempotent.");
  const next = { ...folio, entries: [...folio.entries, Object.freeze({ ...entry })] };
  const balance = calculateFolioBalance(next);
  if (balance.outstanding.amountMinor < 0) throw new Error("Folio payment or credit cannot exceed the outstanding balance.");
  return Object.freeze(next);
}
export function closeFolio(folio: GuestFolio): GuestFolio {
  if (folio.status !== "OPEN") throw new Error("Only an open folio can be closed.");
  const balance = calculateFolioBalance(folio);
  if (balance.outstanding.amountMinor !== 0) throw new Error("A folio can close only when its outstanding balance is zero.");
  return Object.freeze({ ...folio, status: "CLOSED" });
}