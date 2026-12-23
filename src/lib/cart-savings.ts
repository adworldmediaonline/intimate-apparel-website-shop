/**
 * Everything the shopper has saved on this basket, as one figure.
 *
 * The banner used to be handed whichever single percentage was nearest to
 * hand — the coupon's, or the product-level MRP saving, or the auto-applied
 * one — and the first that existed won. A basket with 39% off the list price
 * *and* FIRST10 *and* a free item therefore announced "You saved 39%", which
 * is both wrong and lower than the truth.
 *
 * Three things reduce what is paid and all three belong in the number:
 *
 * 1. The product's own discount, MRP against selling price.
 * 2. A coupon, whether the shopper typed it or it applied itself.
 * 3. The buy-N-get-M offer, which the server prices separately — which is
 *    why it has to be passed in; useCartSummary has never known about it.
 *
 * The percentage is of the list-price subtotal, so it answers "how much less
 * than the ticket price is this", which is what a shopper reads it as.
 * Shipping is left out on purpose: free delivery is not a discount on goods,
 * and counting it makes a cheap basket look more discounted than a dear one.
 */

export type CartSavingsInput = {
  /** Selling-price subtotal, before coupons. */
  subtotal?: number | null;
  /** MRP minus selling price, summed over the lines. */
  productLevelSavings?: number | null;
  /** Coupon money off. */
  discountAmount?: number | null;
  /** A personal voucher, a flat amount off after the coupon. */
  voucherDiscount?: number | null;
};

export type CartSavings = {
  /** Rupees off the list price. */
  amount: number;
  /** Whole percent off the list price, 0 when there is nothing to show. */
  percent: number;
};

const money = (value: unknown): number => {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
};

export function cartSavings(
  summary: CartSavingsInput | null | undefined,
  bogoDiscount: number | null | undefined = 0
): CartSavings {
  const productLevel = money(summary?.productLevelSavings);
  const amount =
    productLevel +
    money(summary?.discountAmount) +
    money(summary?.voucherDiscount) +
    money(bogoDiscount);
  /**
   * The list-price subtotal: what is being charged for the goods plus what
   * has already come off them. `subtotal` is after the product discount but
   * before the coupon, so the coupon, the voucher and the offer are added
   * back too.
   */
  const listSubtotal = money(summary?.subtotal) + productLevel;
  if (listSubtotal <= 0 || amount <= 0) return { amount: 0, percent: 0 };

  return {
    amount: Math.round(amount * 100) / 100,
    // Never 100% while something is still being paid for, and never over it.
    percent: Math.min(100, Math.round((amount / listSubtotal) * 100)),
  };
}
