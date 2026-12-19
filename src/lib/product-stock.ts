/**
 * Whether a product can be bought at all. Single source of truth for
 * purchase blocking.
 *
 * `quantity` on the product is NOT that answer on its own. For a product
 * with configuration groups it is only the fallback for options that do not
 * track their own stock — so a product whose every size holds 50, with 0 on
 * the parent, read as sold out on the grid, on its own page, and in the
 * sticky buy bar, while the sizes underneath were all selectable.
 *
 * The order of the checks matters:
 *
 * 1. `inStock` from the server, which is the same rule applied by
 *    isProductSellable when the product was saved. A card carries this and
 *    nothing else it would need to work it out.
 * 2. Otherwise the groups, if the response has them: every group must offer
 *    something a shopper can pick.
 * 3. Otherwise the plain quantity, which is right for a product with no
 *    options and is what this function always did.
 */

/**
 * The index signature on an option is load-bearing, not decoration.
 *
 * Without it StockOption is a "weak type" — every property optional — and
 * TypeScript refuses any option shape declaring none of them. The catalogue's
 * own option types were written before options tracked stock, so they
 * declare name, price and isSelected and nothing here; the signature is what
 * lets them through. StockProduct needs no such escape hatch: every shape
 * passed to this function already has `quantity`.
 */
type StockOption = {
  quantity?: number | null;
  isPaused?: boolean;
  isHidden?: boolean;
  [key: string]: unknown;
};

type StockProduct = {
  quantity?: number | null;
  inStock?: boolean | null;
  status?: string | null;
  productConfigurations?: { options?: StockOption[] }[] | null;
};

export function isOutOfStock(product: StockProduct | null | undefined): boolean {
  if (product?.status === 'out-of-stock' || product?.status === 'discontinued') return true;
  if (typeof product?.inStock === 'boolean') return !product.inStock;

  const groups = product?.productConfigurations;
  if (Array.isArray(groups) && groups.length > 0) {
    const groupHasStock = (group: { options?: StockOption[] }) =>
      (group.options ?? []).some(option => {
        if (option?.isHidden || option?.isPaused) return false;
        // A null quantity means this option does not track stock of its own,
        // and falls back to the product's — same as the server's rule.
        const quantity = option?.quantity == null ? product?.quantity : option.quantity;
        return (Number(quantity) || 0) > 0;
      });
    return !groups.every(groupHasStock);
  }

  return (Number(product?.quantity) || 0) <= 0;
}

/**
 * Check if a configuration option is out of stock.
 * When quantity is null/undefined, option is not tracked - allow selection (backward compat).
 */
export function isOptionOutOfStock(
  option: { quantity?: number | null } | null | undefined
): boolean {
  if (option == null) return false;
  const qty = Number(option?.quantity);
  if (Number.isNaN(qty)) return false;
  return qty <= 0;
}

/**
 * Paused in the admin: deliberately switched off, not a stock level. Shown on
 * the storefront but greyed out, so a shopper can see the size exists.
 */
export function isOptionPaused(
  option: { isPaused?: boolean } | null | undefined
): boolean {
  return Boolean(option?.isPaused);
}

/**
 * Taken off the storefront: not listed, not selectable, not mentioned. Unlike
 * a paused option, which stays on the page greyed out, a hidden one is not
 * rendered at all — it is a colour or size the store no longer offers.
 *
 * The option is still in the product document, keeping its images and prices,
 * so it can come back without being rebuilt. Hidden options must never be
 * filtered out of `productConfigurations`: the cart keys a line on the option's
 * index, so removing one would renumber every option after it.
 */
export function isOptionHidden(
  option: { isHidden?: boolean } | null | undefined
): boolean {
  return Boolean(option?.isHidden);
}

/** Cannot be bought right now, for any reason. */
export function isOptionUnavailable(
  option:
    | { quantity?: number | null; isPaused?: boolean; isHidden?: boolean }
    | null
    | undefined
): boolean {
  return isOptionHidden(option) || isOptionPaused(option) || isOptionOutOfStock(option);
}

/**
 * Get available quantity for a product with selected configuration options.
 * Returns min of selected option quantities when options have quantity defined.
 * Returns null when no option-level quantity (use product-level quantity).
 */
export function getConfigOptionAvailableQuantity(
  product: unknown,
  selectedConfigurations: Record<number, { optionIndex: number }> | undefined
): number | null {
  const p = product as { productConfigurations?: Array<{ enableCustomNote?: boolean; options?: Array<{ quantity?: number | null }> }> } | null | undefined;
  if (!p?.productConfigurations?.length || !selectedConfigurations || Object.keys(selectedConfigurations).length === 0) {
    return null;
  }
  const quantities: number[] = [];
  for (const configIndexStr of Object.keys(selectedConfigurations)) {
    const configIndex = Number(configIndexStr);
    const config = p.productConfigurations?.[configIndex];
    if (config?.enableCustomNote || !config?.options?.length) continue;
    const sel = selectedConfigurations[configIndex];
    if (sel == null) continue;
    const option = config.options[sel.optionIndex] as { quantity?: number | null } | undefined;
    if (!option) continue;
    const qty = option.quantity;
    if (qty !== null && qty !== undefined && !Number.isNaN(Number(qty))) {
      quantities.push(Number(qty));
    }
  }
  if (quantities.length === 0) return null;
  return Math.min(...quantities);
}
