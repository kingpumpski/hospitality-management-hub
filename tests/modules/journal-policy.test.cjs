/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { money } = require("../../.finance-build/modules/commerce/money.js");
const journal = require("../../.finance-build/modules/finance/journal-policy.js");
const amount = (n) => money(n, "GHS");
const accounts = [
  { id: "cash", code: "1000", name: "Cash", type: "ASSET", active: true },
  { id: "sales", code: "4000", name: "Sales", type: "REVENUE", active: true },
  { id: "inactive", code: "1999", name: "Closed account", type: "ASSET", active: false },
];
const draft = () => ({
  id: "journal-1", organizationId: "org-1", propertyId: "property-1",
  effectiveAt: "2026-12-11T10:00:00Z", currency: "GHS", description: "Cash sale",
  sourceType: "POS_ORDER", sourceId: "order-1",
  lines: [
    { accountId: "cash", debit: amount(12500), credit: amount(0) },
    { accountId: "sales", debit: amount(0), credit: amount(12500) },
  ],
});
const openPeriod = {
  startsAt: "2026-12-01T00:00:00Z", endsAt: "2027-01-01T00:00:00Z", status: "OPEN",
};

test("accepts a balanced journal and reports equal totals", () => {
  const result = journal.validateJournalDraft(draft(), accounts);
  assert.deepEqual(result.errors, []);
  assert.equal(result.debitTotal.amountMinor, 12500);
  assert.equal(result.creditTotal.amountMinor, 12500);
});

test("rejects unbalanced entries, one-sided lines and missing accounts", () => {
  const unbalanced = draft();
  unbalanced.lines[1] = { ...unbalanced.lines[1], credit: amount(12000) };
  assert.ok(journal.validateJournalDraft(unbalanced, accounts).errors.some((e) => e.includes("balance exactly")));
  const badLine = draft();
  badLine.lines[0] = { accountId: "missing", debit: amount(5), credit: amount(5) };
  assert.ok(journal.validateJournalDraft(badLine, accounts).errors.some((e) => e.includes("account does not exist")));
  assert.ok(journal.validateJournalDraft(badLine, accounts).errors.some((e) => e.includes("exactly one")));
});

test("rejects inactive accounts, cross-currency and invalid timestamps", () => {
  const inactive = draft();
  inactive.lines[0] = { ...inactive.lines[0], accountId: "inactive" };
  assert.ok(journal.validateJournalDraft(inactive, accounts).errors.some((e) => e.includes("inactive")));
  const wrongCurrency = draft();
  wrongCurrency.lines[0] = { ...wrongCurrency.lines[0], debit: money(12500, "USD") };
  assert.ok(journal.validateJournalDraft(wrongCurrency, accounts).errors.some((e) => e.includes("journal currency")));
  const invalidDate = { ...draft(), effectiveAt: "2026-12-11T10:00:00" };
  assert.ok(journal.validateJournalDraft(invalidDate, accounts).errors.some((e) => e.includes("explicit timezone")));
});

test("posting requires a balanced journal in an open containing period", () => {
  assert.doesNotThrow(() => journal.assertJournalPostable(draft(), accounts, openPeriod));
  assert.throws(() => journal.assertJournalPostable(draft(), accounts, { ...openPeriod, status: "CLOSED" }), /closed accounting period/);
  assert.throws(() => journal.assertJournalPostable(draft(), accounts, { ...openPeriod, endsAt: "2026-12-10T00:00:00Z" }), /within the accounting period/);
});

test("reversal swaps debit and credit and retains exact values", () => {
  const reversed = journal.buildJournalReversal(draft(), "journal-reversal-1", "2026-12-12T10:00:00Z");
  assert.equal(reversed.sourceType, "JOURNAL_REVERSAL");
  assert.equal(reversed.sourceId, "journal-1");
  assert.equal(reversed.lines[0].debit.amountMinor, 0);
  assert.equal(reversed.lines[0].credit.amountMinor, 12500);
  assert.deepEqual(journal.validateJournalDraft(reversed, accounts).errors, []);
  assert.throws(() => journal.buildJournalReversal(draft(), "journal-1", "2026-12-12T10:00:00Z"), /distinct reversal/);
});
