export type CurrencyCode = string & { readonly __currencyCode: unique symbol };

export type Money = Readonly<{
  amountMinor: number;
  currency: CurrencyCode;
}>;

export function currencyCode(value: string): CurrencyCode {
  const normalized = value.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(normalized)) throw new Error("Currency must be a three-letter ISO-style code.");
  return normalized as CurrencyCode;
}

export function money(amountMinor: number, currency: string): Money {
  if (!Number.isSafeInteger(amountMinor)) throw new Error("Money amount must be a safe integer in minor units.");
  return Object.freeze({ amountMinor, currency: currencyCode(currency) });
}

function assertSameCurrency(left: Money, right: Money): void {
  if (left.currency !== right.currency) throw new Error("Currency mismatch.");
}

export function addMoney(left: Money, right: Money): Money {
  assertSameCurrency(left, right);
  const amount = left.amountMinor + right.amountMinor;
  if (!Number.isSafeInteger(amount)) throw new Error("Money arithmetic exceeded the safe integer range.");
  return money(amount, left.currency);
}

export function subtractMoney(left: Money, right: Money): Money {
  assertSameCurrency(left, right);
  const amount = left.amountMinor - right.amountMinor;
  if (!Number.isSafeInteger(amount)) throw new Error("Money arithmetic exceeded the safe integer range.");
  return money(amount, left.currency);
}

/** Calculate a percentage in basis points with an explicit rounding rule. */
export function percentageOfMoney(
  value: Money,
  basisPoints: number,
  rounding: "HALF_UP" | "DOWN" = "HALF_UP",
): Money {
  if (!Number.isSafeInteger(basisPoints) || basisPoints < 0 || basisPoints > 100_000) {
    throw new Error("Basis points must be an integer between 0 and 100000.");
  }
  const numerator = value.amountMinor * basisPoints;
  if (!Number.isSafeInteger(numerator)) throw new Error("Percentage calculation exceeded the safe integer range.");
  const quotient = Math.trunc(numerator / 10_000);
  const remainder = Math.abs(numerator % 10_000);
  const increment = rounding === "HALF_UP" && remainder >= 5_000 ? Math.sign(numerator) : 0;
  return money(quotient + increment, value.currency);
}

export function sumMoney(values: readonly Money[], currency?: string): Money {
  const target = currency ? currencyCode(currency) : values[0]?.currency;
  if (!target) throw new Error("Currency is required when summing an empty collection.");
  return values.reduce((total, value) => addMoney(total, value), money(0, target));
}

/** Convert a decimal string to minor units without binary floating-point arithmetic. */
export function decimalToMinorUnits(value: string, exponent = 2): number {
  if (!Number.isInteger(exponent) || exponent < 0 || exponent > 6) throw new Error("Currency exponent must be between 0 and 6.");
  const match = /^(-?)(0|[1-9]\d*)(?:\.(\d+))?$/.exec(value.trim());
  if (!match) throw new Error("Amount must be a plain decimal string.");
  const fraction = match[3] ?? "";
  if (fraction.length > exponent) throw new Error("Amount has more fractional digits than the currency supports.");
  const scale = 10 ** exponent;
  const whole = Number(match[2]);
  const fractional = Number((fraction + "0".repeat(exponent)).slice(0, exponent) || "0");
  const result = (whole * scale + fractional) * (match[1] === "-" ? -1 : 1);
  if (!Number.isSafeInteger(result)) throw new Error("Amount exceeds the safe integer range.");
  return result;
}
