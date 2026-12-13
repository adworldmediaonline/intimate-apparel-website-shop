'use client';

import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { set_cart_prices } from '@/redux/features/cartSlice';

/**
 * Bring the cart's prices up to date when the shopper comes back.
 *
 * A cart lives in localStorage and can be weeks old, so each line carries the
 * price it was added at. Checkout prices the cart from the catalogue and
 * charges that — order 1088 was charged Rs.375 for an item listed at Rs.499
 * because nothing ever refreshed the line. Without this the cart would show
 * the old figure and the payment sheet would show a different one.
 *
 * Runs when the cart is first restored and whenever the tab is brought back
 * to the front, which is when a price is most likely to have moved under it.
 * One request, read-only; a failure leaves the cart as it was, because the
 * server reprices again at checkout and is the one that decides.
 */
type CartLine = {
  _id?: string;
  orderQuantity?: number;
  selectedConfigurations?: Record<string, { optionIndex?: number }>;
  selectedOption?: { title?: string };
};

export function useCartPriceRefresh() {
  const dispatch = useDispatch();
  const cartProducts = useSelector(
    (state: { cart: { cart_products: CartLine[] } }) => state.cart.cart_products
  );
  /** The cart as last sent, so a re-render does not re-ask. */
  const lastAsked = useRef('');

  useEffect(() => {
    const items = Array.isArray(cartProducts) ? cartProducts : [];
    if (items.length === 0) return;

    const api = process.env.NEXT_PUBLIC_API_BASE_URL;
    if (!api) return;

    let cancelled = false;

    const refresh = async () => {
      // Identity of the cart, not of its prices: those are what we are asking
      // about, so a changed price must not stop the next question.
      const key = items
        .map(
          item =>
            `${item._id}:${item.orderQuantity}:${JSON.stringify(item.selectedConfigurations ?? {})}:${item.selectedOption?.title ?? ''}`
        )
        .join('|');
      if (key === lastAsked.current) return;
      lastAsked.current = key;

      try {
        const response = await fetch(`${api}/api/cart/reprice`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cart: items }),
        });
        if (!response.ok) return;
        const data = await response.json();
        if (cancelled || !Array.isArray(data?.prices)) return;
        dispatch(set_cart_prices(data.prices));
      } catch {
        // The cart keeps what it had. Checkout prices from the catalogue
        // regardless, so nothing is charged from a stale figure.
      }
    };

    refresh();

    const onFocus = () => {
      // A tab left open for a day is exactly the cart that goes stale.
      lastAsked.current = '';
      refresh();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
    };
  }, [cartProducts, dispatch]);
}

export default useCartPriceRefresh;
