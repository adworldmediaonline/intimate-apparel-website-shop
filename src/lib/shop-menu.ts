import { sortByCategoryOrder } from '@/lib/category-order';
import type { CategoryItem } from '@/lib/server-data';

/**
 * The shop URL for a category name.
 *
 * Lowercase, spaces to hyphens, and the ampersand kept — "Bridal & Honeymoon"
 * becomes `/shop?category=bridal-%26-honeymoon`. That is the form the footer,
 * the homepage tiles, CATEGORY_SEO and sitemap.xml all use, so it is the one
 * that has a title, an H1 and intro copy behind it.
 *
 * `toSlug` is NOT used here: it rewrites `&` to `and`, which produced a
 * second URL for the same seven categories. Nothing linked to that second
 * form from the page source, so no ranking depends on it, but the menus
 * pointed shoppers at a URL the sitemap never claimed.
 */
export const categoryHref = (name: string): string =>
  `/shop?category=${encodeURIComponent(
    String(name).toLowerCase().replace(/\s+/g, '-')
  )}`;

/**
 * A shop category. Subcategories are deliberately not surfaced in the menus:
 * the catalogue's children are fabric notes ("Silk and Polyester") rather than
 * things a shopper browses by, and they made the menu two levels deep for no
 * gain. `/shop?subcategory=` still works if a link to one is shared.
 */
export interface ParentCategory {
  parent: string;
  parentSlug: string;
  href: string;
}

/**
 * The parent categories, in display order, each with the shop URL it opens.
 *
 * Plain module, not the dropdown's own file, because the header renders this
 * list on the server as well: the dropdown is a Radix popover, so its links
 * exist only after a click and Google never saw them in the page source.
 */
export function buildParentList(categories: CategoryItem[]): ParentCategory[] {
  const seen = new Set<string>();
  const result: ParentCategory[] = [];

  for (const cat of categories) {
    const parent = cat.parent || '';
    const parentSlug = parent.toLowerCase().replace(/\s+/g, '-');
    if (!parent || seen.has(parentSlug)) continue;
    seen.add(parentSlug);

    result.push({ parent, parentSlug, href: categoryHref(parent) });
  }

  return sortByCategoryOrder(result, item => item.parent);
}
