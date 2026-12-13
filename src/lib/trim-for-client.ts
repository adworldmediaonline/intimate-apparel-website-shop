/**
 * Drop what the browser never reads, before it crosses the server boundary.
 *
 * Anything a server component hands to a client component is serialised into
 * the page twice over — once in the HTML, once in the RSC payload that
 * rebuilds it — and shipped again on every view and every crawl. A product
 * page measured 356 KB, 285 KB of it that payload. These are whole Mongo
 * documents: `__v`, `updatedAt` and `productId` were all in there, and so was
 * a `link` on every image that nothing in the storefront looks at.
 *
 * Both functions keep every field the UI reads. They are projections, not
 * redesigns: if a component starts needing a dropped field, add it here.
 */

/** Keys on an image-meta object that the storefront actually uses. */
const IMAGE_META_KEEP = ['url', 'fileName', 'title', 'altText'] as const;

type Meta = Record<string, unknown>;

const isMeta = (value: unknown): value is Meta =>
  typeof value === 'object' && value !== null && !Array.isArray(value) &&
  typeof (value as Meta).url === 'string';

/**
 * Strip `link` (and anything else new) from image-meta objects, wherever they
 * sit — on the product, on a configuration option, in an array.
 *
 * `link` is a Cloudinary field carried through from the admin's uploader and
 * repeated on every image of every colour; on a product with seven colours
 * that is 51 copies of a URL no component reads.
 */
export function trimImageMeta<T>(value: T): T {
  if (Array.isArray(value)) return value.map(trimImageMeta) as unknown as T;
  if (typeof value !== 'object' || value === null) return value;

  if (isMeta(value)) {
    const kept: Meta = {};
    for (const key of IMAGE_META_KEEP) {
      if (value[key] !== undefined) kept[key] = value[key];
    }
    return kept as unknown as T;
  }

  const out: Meta = {};
  for (const [key, inner] of Object.entries(value as Meta)) {
    out[key] = trimImageMeta(inner);
  }
  return out as unknown as T;
}

/** A review as the reviews section renders it, and nothing more. */
export type ClientReview = {
  _id?: string;
  rating?: number;
  comment?: string;
  createdAt?: string;
  guestName?: string;
  reviewerName?: string;
  verifiedPurchase?: boolean;
  userId?: { name?: string };
};

/**
 * Keep the eight fields the reviews section reads.
 *
 * A populated review document carries the product id, both timestamps, the
 * schema version and the whole user it belongs to. Eighty-four of those ship
 * with every product page. The section shows a name, a rating, a comment, a
 * date and a verified badge.
 */
export function trimReviewsForClient(reviews: unknown[]): ClientReview[] {
  return reviews
    .filter((review): review is Meta => typeof review === 'object' && review !== null)
    .map(review => {
      const user = review.userId;
      return {
        _id: typeof review._id === 'string' ? review._id : undefined,
        rating: typeof review.rating === 'number' ? review.rating : undefined,
        comment: typeof review.comment === 'string' ? review.comment : undefined,
        createdAt: typeof review.createdAt === 'string' ? review.createdAt : undefined,
        guestName: typeof review.guestName === 'string' ? review.guestName : undefined,
        reviewerName:
          typeof review.reviewerName === 'string' ? review.reviewerName : undefined,
        verifiedPurchase:
          typeof review.verifiedPurchase === 'boolean' ? review.verifiedPurchase : undefined,
        // Only the display name. The rest of a user document has no business
        // in a public page, whatever its size.
        userId:
          typeof user === 'object' && user !== null && 'name' in user
            ? { name: (user as { name?: string }).name }
            : undefined,
      };
    });
}

/**
 * The product, as the buy box needs it.
 *
 * `reviews` is the expensive one: a populated product carries every review it
 * has, so handing the whole document to the buy box shipped all 84 of them a
 * second time — once for the reviews section that renders them, once here for
 * a component that never mentions them. The page measured `verifiedPurchase`
 * 168 times, which is 84 twice over.
 *
 * `__v` and the timestamps go with them; nothing in the storefront reads
 * those either. Everything else is kept, because the buy box spreads the
 * product into the cart line it builds and the cart is read in many places.
 */
export function trimProductForClient<T extends Record<string, unknown>>(product: T): T {
  const { reviews, __v, updatedAt, ...rest } = product as Record<string, unknown>;
  void reviews;
  void __v;
  void updatedAt;
  return trimImageMeta(rest) as T;
}
