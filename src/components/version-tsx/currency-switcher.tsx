'use client';

import { useCurrency } from '@/context/currency-context';
import { CURRENCY_LABELS, type SupportedCurrency } from '@/lib/currency';

/**
 * Let the shopper pick the currency the shop guessed for them.
 *
 * Hidden until more than one is on offer, because a picker with a single
 * entry is furniture. Their choice is remembered and is never overwritten by
 * where they happen to be next time — somebody abroad who prefers to read
 * rupees has said so.
 */
export function CurrencySwitcher({ className }: { className?: string }) {
  const { currency, available, setCurrency } = useCurrency();

  if (available.length < 2) return null;

  return (
    <label className={className}>
      <span className="sr-only">Currency</span>
      <select
        value={currency}
        onChange={event => setCurrency(event.target.value as SupportedCurrency)}
        aria-label="Currency"
        className="cursor-pointer rounded-md border border-[var(--wf-line)] bg-transparent px-2 py-1 text-xs font-semibold outline-none focus:border-[var(--wf-brand)]"
      >
        {available.map(code => (
          <option key={code} value={code}>
            {CURRENCY_LABELS[code].symbol} {code}
          </option>
        ))}
      </select>
    </label>
  );
}

export default CurrencySwitcher;
