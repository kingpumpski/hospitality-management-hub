import { Money, addMoney, money } from "../commerce/money";

export type AccountType = "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE";
export type LedgerAccount = Readonly<{
  id: string; code: string; name: string; type: AccountType; active: boolean;
}>;
export type JournalLine = Readonly<{
  accountId: string; debit: Money; credit: Money; memo?: string;
}>;
export type JournalDraft = Readonly<{
  id: string; organizationId: string; propertyId?: string;
  effectiveAt: string; currency: string; description: string;
  sourceType: string; sourceId: string; lines: readonly JournalLine[];
}>;
export type AccountingPeriod = Readonly<{
  startsAt: string; endsAt: string; status: "OPEN" | "CLOSED";
}>;
export type JournalValidation = Readonly<{
  errors: readonly string[]; debitTotal: Money; creditTotal: Money;
}>;

const timestampPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
function validInstant(value: string): boolean {
  return timestampPattern.test(value) && Number.isFinite(Date.parse(value));
}

export function validateJournalDraft(
  journal: JournalDraft,
  accounts: readonly LedgerAccount[],
): JournalValidation {
  const errors: string[] = [];
  const currency = journal.currency.trim().toUpperCase();
  if (!journal.id.trim() || !journal.organizationId.trim()) errors.push("Journal and organization identifiers are required.");
  if (!journal.description.trim()) errors.push("Journal description is required.");
  if (!journal.sourceType.trim() || !journal.sourceId.trim()) errors.push("Journal source type and source identifier are required.");
  if (!/^[A-Z]{3}$/.test(currency)) errors.push("Journal currency must be a three-letter code.");
  if (!validInstant(journal.effectiveAt)) errors.push("Journal effective time must be a valid ISO timestamp with an explicit timezone.");
  if (journal.lines.length < 2) errors.push("A journal must contain at least two lines.");

  const accountMap = new Map(accounts.map((account) => [account.id, account]));
  let debitTotal = money(0, /^[A-Z]{3}$/.test(currency) ? currency : "XXX");
  let creditTotal = money(0, /^[A-Z]{3}$/.test(currency) ? currency : "XXX");

  for (const [index, line] of journal.lines.entries()) {
    const account = accountMap.get(line.accountId);
    if (!line.accountId.trim() || !account) errors.push(`Line ${index + 1}: account does not exist in the supplied chart.`);
    else if (!account.active) errors.push(`Line ${index + 1}: account is inactive.`);
    if (line.debit.currency !== currency || line.credit.currency !== currency) {
      errors.push(`Line ${index + 1}: debit and credit must use the journal currency.`);
      continue;
    }
    const debit = line.debit.amountMinor, credit = line.credit.amountMinor;
    if (!Number.isSafeInteger(debit) || !Number.isSafeInteger(credit) || debit < 0 || credit < 0) {
      errors.push(`Line ${index + 1}: debit and credit must be non-negative safe integers.`);
      continue;
    }
    if ((debit > 0) === (credit > 0)) errors.push(`Line ${index + 1}: specify exactly one positive debit or credit.`);
    try {
      debitTotal = addMoney(debitTotal, line.debit);
      creditTotal = addMoney(creditTotal, line.credit);
    } catch {
      errors.push("Journal totals exceeded the safe integer range.");
    }
  }
  if (debitTotal.amountMinor !== creditTotal.amountMinor) errors.push("Journal debits and credits must balance exactly.");
  if (debitTotal.amountMinor <= 0) errors.push("Journal total must be greater than zero.");
  return { errors, debitTotal, creditTotal };
}

export function validatePostingPeriod(effectiveAt: string, period: AccountingPeriod): string[] {
  const errors: string[] = [];
  if (!validInstant(effectiveAt) || !validInstant(period.startsAt) || !validInstant(period.endsAt)) {
    errors.push("Journal and accounting period timestamps must be valid ISO instants with explicit timezones.");
    return errors;
  }
  const start = Date.parse(period.startsAt), end = Date.parse(period.endsAt), effective = Date.parse(effectiveAt);
  if (start >= end) errors.push("Accounting period start must precede its end.");
  if (effective < start || effective >= end) errors.push("Journal effective time must fall within the accounting period.");
  if (period.status !== "OPEN") errors.push("Journal cannot be posted to a closed accounting period.");
  return errors;
}

export function assertJournalPostable(
  journal: JournalDraft,
  accounts: readonly LedgerAccount[],
  period: AccountingPeriod,
): void {
  const errors = [
    ...validateJournalDraft(journal, accounts).errors,
    ...validatePostingPeriod(journal.effectiveAt, period),
  ];
  if (errors.length) throw new Error(errors.join(" "));
}

/** Creates an exact, balanced reversal draft; persistence must enforce unique source reversal. */
export function buildJournalReversal(
  original: JournalDraft,
  reversalId: string,
  effectiveAt: string,
): JournalDraft {
  if (!reversalId.trim() || reversalId === original.id) throw new Error("A distinct reversal journal identifier is required.");
  if (!validInstant(effectiveAt)) throw new Error("Reversal time must be a valid ISO timestamp with an explicit timezone.");
  return Object.freeze({
    ...original,
    id: reversalId,
    effectiveAt,
    description: `Reversal: ${original.description}`,
    sourceType: "JOURNAL_REVERSAL",
    sourceId: original.id,
    lines: Object.freeze(original.lines.map((line) => Object.freeze({
      ...line, debit: line.credit, credit: line.debit,
      memo: line.memo ? `Reversal: ${line.memo}` : "Reversal",
    }))),
  });
}
