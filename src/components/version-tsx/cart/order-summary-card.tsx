'use client';

import { CURRENCY_SYMBOL } from '@/lib/brand';
import Money from '@/components/version-tsx/money';
import { useCurrency } from '@/context/currency-context';

export interface OrderSummaryCardProps {
  subtotal: number;
  discountAmount: number;
  couponCode: string | null;
  effectiveShippingCost: number;
  qualifiesForFreeShipping: boolean;
  displayTotal: number;
  currencySymbol?: string;
  /** When true, discount was auto-applied - hide discount line (shown in AutoApplySavingsBanner) */
  isAutoApplied?: boolean;
  /** When true, renders without card wrapper (for inline use in cart page, etc.) */
  variant?: 'card' | 'inline' | 'sidebar';
  /** When a shipping tier discount is applied (e.g. 50) - shows "50% off" next to shipping */
  shippingDiscountPercent?: number | null;
  /** Buy-N-get-M saving, priced by the server. Its own line: it is not a
   *  coupon and lumping the two together makes neither legible. */
  bogoDiscount?: number;
  /** Offer name, for the line label. */
  bogoLabel?: string;
  /** A personal voucher, taken off after everything else. Its own line: it is
   *  neither the coupon nor the offer, and a customer who was emailed a
   *  voucher wants to see that it was used. */
  voucherDiscount?: number;
  /** The code, so the line can name it. */
  voucherCode?: string | null;
  /** Leave the total out. For the cart drawer, where the breakdown scrolls
   *  with the items and the total is pinned above the checkout button —
   *  printing it in both places makes the drawer look like it disagrees
   *  with itself. */
  hideTotal?: boolean;
}

export function OrderSummaryCard({
  subtotal,
  discountAmount,
  couponCode,
  effectiveShippingCost,
  qualifiesForFreeShipping,
  displayTotal,
  currencySymbol = CURRENCY_SYMBOL,
  isAutoApplied = false,
  variant = 'card',
  shippingDiscountPercent,
  bogoDiscount = 0,
  bogoLabel,
  voucherDiscount = 0,
  voucherCode,
  hideTotal = false,
}: OrderSummaryCardProps) {
  const { format } = useCurrency();
  const isSidebar = variant === 'sidebar';
  const displayCouponCode = couponCode?.startsWith('checkout-promo:')
    ? null
    : couponCode;

  const lineItemClass = 'flex items-center justify-between';
  const labelClass = isSidebar
    ? 'text-sm font-normal text-muted-foreground'
    : 'text-sm text-muted-foreground';
  const valueClass = isSidebar
    ? 'text-sm font-normal tabular-nums text-foreground'
    : 'text-sm font-semibold tabular-nums text-foreground';

  const lineItems = (
    <div className={isSidebar ? 'space-y-4' : 'space-y-3'}>
      <div className={lineItemClass}>
        <span className={labelClass}>Subtotal</span>
        <span className={valueClass}>
          <Money inr={subtotal} />
        </span>
      </div>
      {discountAmount > 0 && !isAutoApplied && (
        <div className={`${lineItemClass} text-emerald-600 dark:text-emerald-400`}>
          <span className="text-sm font-normal">
            Discount{displayCouponCode ? ` (${displayCouponCode})` : ''}
          </span>
          <span className="text-sm font-normal tabular-nums">
            -<Money inr={discountAmount} />
          </span>
        </div>
      )}
      {bogoDiscount > 0 && (
        <div className={`${lineItemClass} text-[var(--wf-now)]`}>
          <span className="text-sm font-normal">{bogoLabel || 'Offer'}</span>
          <span className="text-sm font-normal tabular-nums">
            -<Money inr={bogoDiscount} />
          </span>
        </div>
      )}
      {voucherDiscount > 0 && (
        <div className={`${lineItemClass} text-emerald-600 dark:text-emerald-400`}>
          <span className="text-sm font-normal">
            Voucher{voucherCode ? ` (${voucherCode})` : ''}
          </span>
          <span className="text-sm font-normal tabular-nums">
            -<Money inr={voucherDiscount} />
          </span>
        </div>
      )}
      {effectiveShippingCost > 0 && (
        <div className={lineItemClass}>
          <span className={labelClass}>
            Shipping
            {shippingDiscountPercent != null && shippingDiscountPercent > 0 && (
              <span className="text-emerald-600 dark:text-emerald-400 ml-1.5 font-medium">
                ({shippingDiscountPercent}% off)
              </span>
            )}
          </span>
          <span className={valueClass}>
            <Money inr={effectiveShippingCost} />
          </span>
        </div>
      )}
      {qualifiesForFreeShipping && (
        <div className={`${lineItemClass} text-emerald-600 dark:text-emerald-400`}>
          <span className="text-sm font-normal">Shipping</span>
          <span className="text-sm font-semibold">Free</span>
        </div>
      )}
    </div>
  );

  const totalLabel = 'Total';
  /* The shopper's currency, like every other line here. Display only —
     checkout bills in rupees and says so. */
  const totalAmountFormatted = format(displayTotal);

  const totalSection = isSidebar ? (
    <>
      <div
        className="my-5 border-t-2 border-dashed border-border"
        aria-hidden
      />
      <div className="flex items-center justify-between">
        <span className="text-base font-bold text-foreground">{totalLabel}</span>
        <span className="text-base font-bold tabular-nums text-foreground">
          {totalAmountFormatted}
        </span>
      </div>
    </>
  ) : (
    <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3">
      <span className="text-base font-bold text-foreground">{totalLabel}</span>
      <span className="text-xl font-bold tabular-nums text-foreground">
        {totalAmountFormatted}
      </span>
    </div>
  );

  const content = (
    <>
      {isSidebar && (
        <h3 className="mb-5 text-lg font-bold tracking-tight text-foreground">
          Order Summary
        </h3>
      )}
      {lineItems}
      {!hideTotal && totalSection}
    </>
  );

  if (variant === 'inline') {
    return <>{content}</>;
  }

  if (variant === 'sidebar') {
    return (
      <div className="w-full">
        {content}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border/50 bg-card p-4 shadow-sm">
      {content}
    </div>
  );
}
