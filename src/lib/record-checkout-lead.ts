import { getOrCreateShopCartIntentSessionKey } from '@/lib/shop-cart-intent/session-key';

/**
 * Tell the shop who is checking out, before they pay.
 *
 * Someone who has typed their name, phone and address and then goes quiet is
 * the lead worth calling back. Until this, an attempt was recorded only once
 * the payment sheet opened, so everyone who left at the address step left no
 * trace at all.
 *
 * Fire and forget. It is never awaited, never throws, and its failure is
 * invisible: a lead that cannot be written must not stand between a shopper
 * and paying. The backend keys on the cart session, so going back and editing
 * the address updates the one row rather than adding another.
 */
type Values = Record<string, unknown>;

const text = (value: unknown) => String(value ?? '').trim();

export function recordCheckoutLead({
  values,
  cart,
  couponCode,
}: {
  values: Values;
  cart: Array<Record<string, unknown>>;
  couponCode?: string | null;
}): void {
  const api = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!api || typeof window === 'undefined') return;

  // Without a name or a way to reach them it is not a lead, and a row of
  // blanks is worse than no row: somebody has to read this list.
  const contact = text(values.contact ?? values.phone);
  const email = text(values.email);
  if (!contact && !email) return;

  const lines = Array.isArray(cart) ? cart : [];
  const amount = lines.reduce(
    (sum, item) =>
      sum +
      (Number(item?.finalPriceDiscount ?? item?.price) || 0) *
        (Number(item?.orderQuantity) || 1),
    0
  );

  const body = JSON.stringify({
    cartSessionKey: getOrCreateShopCartIntentSessionKey(),
    name: text(values.firstName ? `${values.firstName} ${values.lastName ?? ''}` : values.name),
    email,
    contact,
    address: text(values.address),
    city: text(values.city),
    state: text(values.state),
    zipCode: text(values.zipCode),
    country: text(values.country),
    couponCode: text(couponCode),
    cart: lines,
    amount: Math.round(amount * 100) / 100,
  });

  /**
   * `keepalive` so the request survives the navigation to the payment step
   * that happens immediately after — and so it still goes if the shopper
   * closes the tab, which is precisely the person this list is for.
   */
  try {
    void fetch(`${api}/api/checkout-attempt/lead`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Nothing to do, and nothing that should reach the shopper.
  }
}

export default recordCheckoutLead;
