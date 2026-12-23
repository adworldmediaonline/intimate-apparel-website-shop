'use client';
import { useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';

import { AddToCartAnimationProvider } from '@/context/add-to-cart-animation-context';
import { CurrencyProvider } from '@/context/currency-context';
import CartConfirmationModal from '@/components/modals/cart-confirmation-modal';
import { useCouponAutoApply } from '@/hooks/use-coupon-auto-apply';
import { useCouponRevalidation } from '@/hooks/use-coupon-revalidation';
import { useCartPriceRefresh } from '@/hooks/use-cart-price-refresh';

import {
  get_applied_coupon,
  get_applied_voucher,
  get_cart_products,
  initialOrderQuantity,
} from '@/redux/features/cartSlice';
import { get_compare_products } from '@/redux/features/compareSlice';
import { get_wishlist_products } from '@/redux/features/wishlist-slice';

interface WrapperProps {
  children: React.ReactNode;
}

const Wrapper = ({ children }: WrapperProps) => {
  const dispatch = useDispatch();
  const hasInitialized = useRef(false);

  useCouponAutoApply();
  // An applied coupon has to follow the cart: see the hook for why.
  useCouponRevalidation();
  // The cart can be weeks old; checkout prices from the catalogue, so the
  // cart has to show the same figure. See the hook.
  useCartPriceRefresh();

  useEffect(() => {
    // Defer Redux initialization to reduce Total Blocking Time
    // Use requestIdleCallback to load after initial paint, or fallback to setTimeout
    const initializeRedux = () => {
      if (!hasInitialized.current) {
        dispatch(get_cart_products());
        // Restore the coupon too: a step change is a real navigation now.
        dispatch(get_applied_coupon());
        // And the voucher, which sits in its own slot beside it.
        dispatch(get_applied_voucher());
        dispatch(get_wishlist_products());
        dispatch(get_compare_products());
        dispatch(initialOrderQuantity());
        hasInitialized.current = true;
      }
    };

    // Use requestIdleCallback if available (runs when browser is idle)
    // Fallback to setTimeout for browsers that don't support it
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const id = requestIdleCallback(initializeRedux, { timeout: 500 });
      return () => cancelIdleCallback(id);
    } else {
      // Fallback: defer to after first paint (100ms delay)
      const timeoutId = setTimeout(initializeRedux, 100);
      return () => clearTimeout(timeoutId);
    }
  }, [dispatch]);

  return (
    <AddToCartAnimationProvider>
      {/* Prices settle to the shopper's currency here. An international card
          is charged in that currency too, at a figure the server quotes from
          the same rate — nothing computed in here is ever the charge. The
          order, the invoice and any refund stay in rupees. */}
      <CurrencyProvider>
        <div id="wrapper">
          {children}
          <CartConfirmationModal />
        </div>
      </CurrencyProvider>
    </AddToCartAnimationProvider>
  );
};

export default Wrapper;
