'use client';

import { useCurrency } from '@/context/currency-context';

/**
 * A price, in whatever the shopper reads.
 *
 * Takes rupees — always rupees, the number the catalogue stores — and prints
 * the converted figure. The server renders rupees into the HTML and this
 * settles on the shopper's currency once it is known, so the catalogue pages
 * stay cached and a crawler still costs nothing.
 *
 * Display only. Nothing converted here reaches an order: checkout bills in
 * rupees and says so.
 */
export function Money({
  inr,
  className,
}: {
  inr: number | string | null | undefined;
  className?: string;
}) {
  const { format } = useCurrency();
  const amount = Number(inr);
  return (
    <span className={className}>{format(Number.isFinite(amount) ? amount : 0)}</span>
  );
}

export default Money;
