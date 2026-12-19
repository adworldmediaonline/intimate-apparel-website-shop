/**
 * The shop window converts; the till does not.
 *
 *   node scripts/check-currency.mjs
 */
import assert from 'node:assert/strict';

import {
  convertFromInr,
  currencyForCountry,
  formatMoney,
  priceFromInr,
} from '../src/lib/currency.ts';

// Where a shopper is decides what they read.
assert.equal(currencyForCountry('DE'), 'EUR');
assert.equal(currencyForCountry('FR'), 'EUR');
assert.equal(currencyForCountry('GB'), 'GBP');
assert.equal(currencyForCountry('uk'), 'GBP', 'case and the old code both');
assert.equal(currencyForCountry('US'), 'USD');
assert.equal(currencyForCountry('CA'), 'USD');
assert.equal(currencyForCountry('AU'), 'USD');
assert.equal(currencyForCountry('NZ'), 'USD');
assert.equal(currencyForCountry('SG'), 'USD');

// Home, and everywhere the shop has not thought about, reads rupees.
assert.equal(currencyForCountry('IN'), 'INR');
assert.equal(currencyForCountry('JP'), 'INR');
assert.equal(currencyForCountry(''), 'INR');
assert.equal(currencyForCountry(null), 'INR');

const rates = { EUR: 92, GBP: 107, USD: 85 };

// 1 EUR = 92 rupees, so 2,760 rupees is 30 euro.
assert.deepEqual(convertFromInr(2760, 'EUR', rates), { amount: 30, currency: 'EUR' });
assert.deepEqual(convertFromInr(1950, 'INR', rates), { amount: 1950, currency: 'INR' });

/**
 * A rate nobody has set must not price the catalogue.
 *
 * Dividing by zero gives Infinity and dividing by undefined gives NaN; both
 * would print as a price. The shopper stays on rupees instead.
 */
for (const bad of [{}, { EUR: 0 }, { EUR: -5 }, { EUR: null }, { EUR: 'x' }]) {
  assert.deepEqual(
    convertFromInr(2760, 'EUR', bad),
    { amount: 2760, currency: 'INR' },
    `an unusable rate must fall back to rupees: ${JSON.stringify(bad)}`
  );
}

// Rubbish in does not become a price.
assert.deepEqual(convertFromInr(NaN, 'EUR', rates), { amount: 0, currency: 'INR' });
assert.deepEqual(convertFromInr(undefined, 'EUR', rates), { amount: 0, currency: 'INR' });

// Rupees are whole; the others keep their two decimals.
assert.equal(formatMoney(1950, 'INR'), '₹1,950');
assert.equal(formatMoney(30, 'EUR'), '€30.00');
assert.equal(formatMoney(29.99, 'USD'), '$29.99');
assert.equal(formatMoney(0, 'GBP'), '£0.00');

// End to end, and the fallback carries the rupee sign — not a euro sign on a
// rupee figure, which is the one way this could mislead.
assert.equal(priceFromInr(2760, 'EUR', rates), '€30.00');
assert.equal(priceFromInr(2760, 'EUR', {}), '₹2,760');

/**
 * The margin makes the shown price match what a card will really bill.
 *
 * The shop is paid in rupees and carries no exchange risk; the shopper's
 * bank converts a couple of percent worse than the mid-market rate. Without
 * this the site shows one number and the statement another.
 */
{
  // 1 USD = 92.31, so 1,950 rupees is 21.12 at mid-market.
  assert.equal(priceFromInr(1950, 'USD', { USD: 92.31 }, 0), '$21.12');
  // At 3% the shopper is quoted what their card will actually take.
  assert.equal(priceFromInr(1950, 'USD', { USD: 92.31 }, 3), '$21.76');
  // More margin is a dearer price, never a cheaper one.
  const plain = convertFromInr(1950, 'USD', { USD: 92.31 }, 0).amount;
  const withMargin = convertFromInr(1950, 'USD', { USD: 92.31 }, 3).amount;
  assert.ok(withMargin > plain, 'a margin must raise the shown price');
  // Rubbish margins are ignored rather than pricing from nothing.
  for (const bad of [-5, NaN, undefined, null, 'x']) {
    assert.equal(convertFromInr(1950, 'USD', { USD: 92.31 }, bad).amount, plain);
  }
  // Rupees never carry it: there is no conversion to pay for.
  assert.equal(priceFromInr(1950, 'INR', {}, 3), '₹1,950');
}

console.log('currency: converts the window, falls back to rupees — all checks pass');
