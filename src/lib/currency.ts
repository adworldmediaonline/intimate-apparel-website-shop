/**
 * Prices in the shopper's own currency.
 *
 * Every order is *recorded* in INR: the GST invoice is in rupees, the order
 * total is in rupees, and the Merchant and Meta feeds report rupees. An
 * international card is now charged in the shopper's currency, but the
 * figure it is charged is quoted by the server, from the same stored rate
 * and margin as this file uses, and the server refuses any payment whose
 * amount does not match its own quote.
 *
 * So nothing here decides what anybody pays, and it must stay that way: the
 * moment a number computed in the browser is taken as the charge, two
 * systems are pricing the same cart and one of them is wrong.
 */

export const BASE_CURRENCY = 'INR';

export type SupportedCurrency = 'INR' | 'EUR' | 'GBP' | 'USD';

export const CURRENCY_LABELS: Record<SupportedCurrency, { symbol: string; name: string }> = {
  INR: { symbol: '₹', name: 'Indian Rupee' },
  EUR: { symbol: '€', name: 'Euro' },
  GBP: { symbol: '£', name: 'British Pound' },
  USD: { symbol: '$', name: 'US Dollar' },
};

/** The twenty countries that pay in euro. */
const EURO_COUNTRIES = [
  'AT', 'BE', 'HR', 'CY', 'EE', 'FI', 'FR', 'DE', 'GR', 'IE',
  'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PT', 'SK', 'SI', 'ES',
];

/**
 * Countries shown US dollars.
 *
 * Canada, Australia, New Zealand and Singapore each have their own dollar,
 * and each is worth a good deal less than this one — so a shopper in Sydney
 * reading "$30" is reading a lower number than they will be billed. Showing
 * USD to all of them is the shop's decision, not an accident; if that ever
 * stings, the answer is a rate per country, not a different symbol.
 */
const USD_COUNTRIES = ['US', 'CA', 'AU', 'NZ', 'SG'];

/**
 * Which currency a country reads prices in.
 *
 * Anywhere not named gets rupees — including India, and including everywhere
 * the shop has not thought about. A visitor seeing the home currency is
 * ordinary; a visitor seeing a converted price the shop never set a rate for
 * is a bug with a number on it.
 */
export function currencyForCountry(country: string | null | undefined): SupportedCurrency {
  const code = String(country ?? '').trim().toUpperCase();
  if (!code) return 'INR';
  if (code === 'GB' || code === 'UK') return 'GBP';
  if (EURO_COUNTRIES.includes(code)) return 'EUR';
  if (USD_COUNTRIES.includes(code)) return 'USD';
  return 'INR';
}

export type CurrencyRates = Partial<Record<SupportedCurrency, number>>;

/**
 * Convert from rupees.
 *
 * A rate is "how many rupees one unit is worth", which is how an admin reads
 * it off a newspaper: 1 EUR = 92. A missing or non-positive rate means that
 * currency is not offered, and the amount comes back in rupees rather than
 * being divided by nothing.
 */
export function convertFromInr(
  amountInr: number,
  currency: SupportedCurrency,
  rates: CurrencyRates,
  /**
   * Percent added to the shown price, to match what a card will really bill.
   *
   * The shop is paid in rupees and carries no exchange risk; it is the
   * shopper's bank that converts, a couple of percent worse than the
   * mid-market rate these are quoted from. Without this the site shows
   * $21.12 and the statement later reads $21.70, which looks like a lie.
   */
  marginPercent = 0
): { amount: number; currency: SupportedCurrency } {
  const value = Number(amountInr);
  if (!Number.isFinite(value)) return { amount: 0, currency: 'INR' };
  if (currency === 'INR') return { amount: value, currency: 'INR' };

  const rate = Number(rates?.[currency]);
  if (!Number.isFinite(rate) || rate <= 0) return { amount: value, currency: 'INR' };

  // A smaller effective rate means more of the foreign currency per rupee,
  // which is exactly what the shopper's bank will do to them.
  const margin = Number(marginPercent);
  const effective = Number.isFinite(margin) && margin > 0 ? rate / (1 + margin / 100) : rate;

  return { amount: Math.round((value / effective) * 100) / 100, currency };
}

/**
 * A price, written out.
 *
 * Rupees keep whole numbers — a shop that prices at 1,950 should not print
 * 1,950.00 — while the others keep their two decimals, because 29.99 is a
 * price and 30 is a rounding.
 */
export function formatMoney(amount: number, currency: SupportedCurrency): string {
  const value = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const { symbol } = CURRENCY_LABELS[currency] ?? CURRENCY_LABELS.INR;
  const decimals = currency === 'INR' ? (Number.isInteger(value) ? 0 : 2) : 2;
  return `${symbol}${value.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

/** One step: rupees in, the shopper's price out. */
export function priceFromInr(
  amountInr: number,
  currency: SupportedCurrency,
  rates: CurrencyRates,
  marginPercent = 0
): string {
  const converted = convertFromInr(amountInr, currency, rates, marginPercent);
  return formatMoney(converted.amount, converted.currency);
}
