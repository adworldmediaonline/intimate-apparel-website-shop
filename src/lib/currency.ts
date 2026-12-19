/**
 * Prices in the shopper's own currency. Display only.
 *
 * Every order is charged in INR: Razorpay settles in rupees, the GST invoice
 * is in rupees, and the Merchant and Meta feeds report rupees. This converts
 * the shop window so a visitor in Berlin reads a price they can judge —
 * checkout then says, plainly, what they will actually be billed.
 *
 * Nothing here decides what anybody pays. Keep it that way: the moment a
 * converted figure reaches an order, two systems are pricing the same cart.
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
  rates: CurrencyRates
): { amount: number; currency: SupportedCurrency } {
  const value = Number(amountInr);
  if (!Number.isFinite(value)) return { amount: 0, currency: 'INR' };
  if (currency === 'INR') return { amount: value, currency: 'INR' };

  const rate = Number(rates?.[currency]);
  if (!Number.isFinite(rate) || rate <= 0) return { amount: value, currency: 'INR' };

  return { amount: Math.round((value / rate) * 100) / 100, currency };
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
  rates: CurrencyRates
): string {
  const converted = convertFromInr(amountInr, currency, rates);
  return formatMoney(converted.amount, converted.currency);
}
