/**
 * Titles and descriptions that fit what a search result actually shows.
 *
 * Both of these were being built by `.slice(160)` on raw product copy, which
 * cuts wherever the 160th character happens to land — 21 product pages
 * shipped a description ending mid-word ("...a soft satin fini"). Google
 * rewrites a description it cannot use, so the page loses the one sentence
 * the shop chose for itself.
 */

/** Roughly where Google truncates a description. */
const DESCRIPTION_LIMIT = 155;

/** Roughly where Google truncates a title in results. */
const TITLE_LIMIT = 60;

/** Strips HTML tags, entities and collapsed whitespace out of CMS copy. */
export const plainText = (html: string | null | undefined): string =>
  String(html ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * A description that ends somewhere a reader would end.
 *
 * Prefers the last sentence boundary once the text is long enough for that to
 * leave a usable description, and otherwise the last whole word, with an
 * ellipsis to show it continues. Trailing commas and dashes go with it.
 */
export const metaDescription = (
  text: string | null | undefined,
  limit: number = DESCRIPTION_LIMIT
): string => {
  const clean = plainText(text);
  if (clean.length <= limit) return clean;

  const window = clean.slice(0, limit + 1);

  // A full stop past the halfway mark: end the sentence and stop there. Below
  // that it is throwing away more than half the description to gain a period.
  const sentenceEnd = Math.max(
    window.lastIndexOf('. '),
    window.lastIndexOf('! '),
    window.lastIndexOf('? ')
  );
  if (sentenceEnd >= limit * 0.5) return window.slice(0, sentenceEnd + 1).trim();

  const lastSpace = window.lastIndexOf(' ');
  const cut = lastSpace > 0 ? window.slice(0, lastSpace) : clean.slice(0, limit);
  return `${cut.replace(/[\s,;:–—-]+$/, '')}…`;
};

/**
 * `Name | Brand`, with the brand dropped rather than the product name.
 *
 * A title over the limit is cut by the search engine from the right, so a
 * long product name with a suffix loses the suffix anyway — but it loses it
 * mid-word, leaving "... | Unwrap H". Dropping it here is the same title,
 * minus the damage. If the name alone is too long it is left whole: cutting
 * the product's own name helps nobody.
 */
export const pageTitle = (
  name: string,
  brandName: string,
  limit: number = TITLE_LIMIT
): string => {
  const base = plainText(name);
  const withBrand = `${base} | ${brandName}`;
  return withBrand.length <= limit ? withBrand : base;
};
