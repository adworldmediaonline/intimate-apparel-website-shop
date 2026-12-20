/**
 * Per-page SEO for the shop's filtered views.
 *
 * All thirteen category and collection pages shipped with one title
 * ("Unwrap Her — Shop"), one description, no H1, and a canonical pointing at
 * /shop — which tells Google they are copies of /shop and that it should
 * index /shop instead. They could not rank for "babydoll" or "bridal
 * lingerie" no matter what was on them, because as far as search was
 * concerned they did not exist as pages.
 *
 * Keyed by the slug in the query string. A filter combination nobody wrote
 * copy for (two categories, a colour, a search) falls back to the generic
 * shop metadata and stays canonical to /shop, which is the right answer for
 * a view that is genuinely a filtered slice rather than a page of its own.
 *
 * The intro copy is here rather than in the CMS deliberately: it is the
 * thing search reads to tell these pages apart, and it should not be able to
 * disappear because a content row was deleted. An editor who wants different
 * words can still override title and description per page in the CMS.
 */

export type ShopSeoEntry = {
  /** The <title>, written to stay under 60 characters where possible. */
  title: string;
  /** The one H1 on the page. */
  h1: string;
  /** Max 155 characters, ending on a whole sentence. */
  description: string;
  /** 80–150 words, shown under the grid. */
  intro: string;
  /**
   * Set when this page duplicates another one's products, as the collection
   * pages that mirror a category do. Canonical points there instead.
   */
  canonicalTo?: string;
};

const CATEGORY_SEO: Record<string, ShopSeoEntry> = {
  'bridal-&-honeymoon': {
    title: 'Bridal Lingerie & Honeymoon Nightwear | Unwrap Her',
    h1: 'Bridal & Honeymoon Lingerie',
    description:
      'Shop bridal lingerie at Unwrap Her – sheer maxi nightgowns, lace bodysuits and honeymoon sets. Free shipping across India, discreet packaging.',
    intro:
      'Bridal lingerie for the wedding night and the fortnight that follows it. This is the collection brides buy from: sheer maxi nightgowns with lace bodices, corset sets, and satin robes cut long enough to wear down a hotel corridor. Most pieces come in ivory, blush and wine, and the sets arrive matched so there is nothing left to pair up at the last minute. Sizes run S to XL, with a size guide on every product page and a free exchange if the fit is wrong. Every order is packed in a plain outer box with no brand name on it, and the invoice goes by email rather than inside the parcel.',
  },
  'role-play-&-costume': {
    title: 'Roleplay Lingerie Costumes – Nurse, Maid & More | Unwrap Her',
    h1: 'Role Play & Costume Lingerie',
    description:
      'Shop roleplay lingerie at Unwrap Her – nurse, maid and officer costume sets. Free shipping across India, discreet packaging, easy size exchange.',
    intro:
      'Costume sets made as lingerie first and fancy dress second, so the fabric and the fit hold up to more than one evening. The range covers nurse, French maid, police officer, sailor and schoolgirl, each sold as a complete set with the cap, apron, tie or cuffs included rather than as separates you have to assemble. Pieces are cut in satin, mesh and wet-look stretch, with adjustable ties at the waist and back so one size covers a wider range than a zip would. Sizes S to XL. Everything ships in a plain box with no brand name and no description of the contents on the label.',
  },
  'baby-doll': {
    title: 'Babydoll Nightwear & Sheer Babydolls | Unwrap Her',
    h1: 'Babydoll Lingerie',
    description:
      'Shop babydoll nightwear at Unwrap Her – sheer babydolls, lace-cup sets and matching thongs. Free shipping across India, discreet packaging.',
    intro:
      'Babydolls that skim rather than cling, cut short at the front with a flared hem that moves. The lace-cup styles have light underwiring for shape; the sheer mesh ones are unlined and sit loose from the bust down, which is the more forgiving cut if you are between sizes. Nearly every babydoll here is sold with its matching thong, and several come with a floral or embroidered overlay that reads as a nightdress in daylight and as something else by lamplight. Sizes S to XL, with the bust and length measurements listed per size on each page. Free shipping across India and a seven-day exchange on fit.',
  },
  'lace-&-body-stocking': {
    title: 'Lace Lingerie & Body Stockings | Unwrap Her',
    h1: 'Lace & Body Stockings',
    description:
      'Shop lace lingerie at Unwrap Her – body stockings, strappy lace sets and garter belts. Free shipping across India, discreet packaging.',
    intro:
      'Lace worn as the whole garment rather than as trim. Body stockings here are a single piece from shoulder to ankle in fine stretch net, which means no waistband and nothing to adjust once it is on; the lace sets are bra, thong and garter belt sold together, with thigh-highs included on several. The net is a four-way stretch, so one size genuinely covers a range of heights — the fit notes on each page say which. Sizes S to XL. Orders go out in a plain outer box with no brand name, and the courier label carries nothing about what is inside.',
  },
  'body-suits': {
    title: 'Lace & Sheer Bodysuits for Women | Unwrap Her',
    h1: 'Bodysuits',
    description:
      'Shop bodysuits at Unwrap Her – lace, mesh and wet-look styles with press-stud closures. Free shipping across India, discreet packaging.',
    intro:
      'Bodysuits in lace, sheer mesh and wet-look stretch, all fastening with press studs at the gusset so they come off without coming over your head. Several of these are cut high on the hip and low at the back, which is what makes them wearable under a slip dress as well as on their own. The ring-strap and buckle styles are adjustable at the shoulder; the puff-sleeve and halter styles are not, so check the length measurement if you are tall. Sizes S to XL with a size guide on every page, free shipping across India, and an exchange if the fit is wrong.',
  },
  lingerie: {
    title: 'Sexy Lingerie Sets for Women | Unwrap Her',
    h1: 'Lingerie Sets',
    description:
      'Shop lingerie sets at Unwrap Her – bra and thong sets, teddies and garter sets. Free shipping across India, discreet packaging, easy exchange.',
    intro:
      'Matched lingerie sold as a set, so the bra, the thong and whatever else comes with it are the same lace and the same colour. The range runs from two-piece bra and thong sets through strappy teddies and monokinis to full garter sets with wrist cuffs and thigh-highs. Strapping is adjustable at the shoulder and the hip on most styles, which is the difference between a set that fits and one that sits in a drawer. Sizes S to XL, measurements listed per size. Free shipping across India, plain discreet packaging with no brand name outside, and a seven-day exchange on fit.',
  },
  'night-suits': {
    title: 'Night Suits & Cami Shorts Sets for Women | Unwrap Her',
    h1: 'Night Suits',
    description:
      'Shop night suits at Unwrap Her – ribbed cami and shorts sets, satin pyjamas and tees. Free shipping across India, discreet packaging.',
    intro:
      'Night suits for actually sleeping in: ribbed cotton cami and shorts sets, satin shirt-and-shorts pairs, and round-neck tees with matching bottoms. The ribbed sets are the ones most people reorder — they are soft from the first wash, the shorts have a flat covered waistband rather than exposed elastic, and they survive a hot Indian summer better than satin does. The printed styles come in strawberry, cherry, butterfly and heart patterns. Sizes S to XL. Free shipping across India, a seven-day exchange on fit, and the same plain discreet outer box as everything else we send.',
  },
};

const COLLECTION_SEO: Record<string, ShopSeoEntry> = {
  'new-arrivals': {
    title: 'New Arrivals – Latest Lingerie & Nightwear | Unwrap Her',
    h1: 'New Arrivals',
    description:
      'The latest lingerie and nightwear at Unwrap Her – new babydolls, bodysuits and sets. Free shipping across India, discreet packaging.',
    intro:
      'Everything added to the shop most recently, newest first. New pieces usually land in small runs of one or two colours before the rest follow, so this is where a style appears first and where the full size range is most likely to still be complete. If something here is already marked out of stock in your size, the restock is normally two to three weeks. Sizes S to XL across the range, with measurements on every product page. Free shipping across India, plain discreet packaging with no brand name on the outside, and a seven-day exchange if the fit is not right.',
  },
  bestsellers: {
    title: 'Bestselling Lingerie & Nightwear | Unwrap Her',
    h1: 'Bestsellers',
    description:
      'Our bestselling lingerie and nightwear at Unwrap Her – the pieces customers reorder. Free shipping across India, discreet packaging.',
    intro:
      'The pieces that sell out and get reordered — ranked by what customers actually buy rather than by what we would like to push. In practice that means the ribbed cami sets, the lace-bodice babydolls and the bridal maxi nightgowns keep the top places, which tells you something about fit: these are the cuts that work on the widest range of bodies. Reviews on each page are from verified orders only. Sizes S to XL, free shipping across India, discreet plain packaging, and a seven-day exchange if the size is wrong.',
  },
  honeymoon: {
    title: 'Honeymoon Lingerie & Nightwear | Unwrap Her',
    h1: 'Honeymoon Collection',
    description:
      'Shop honeymoon lingerie at Unwrap Her – sheer nightgowns, lace sets and robes. Free shipping across India, discreet packaging.',
    intro:
      'Chosen for a suitcase: pieces that fold small, do not need an iron, and cover the whole trip rather than one night. Sheer maxi nightgowns and satin robes for the evening, lighter lace sets and babydolls for the rest of it, mostly in ivory, blush, wine and black so they photograph well against hotel linen. Satin and mesh both dry overnight on a hanger, which matters more than it sounds on a ten-day trip. Sizes S to XL with measurements on each page, free shipping across India, and plain discreet packaging with nothing on the outside to say what is in it.',
  },
  'first-night': {
    title: 'First Night Lingerie for Brides | Unwrap Her',
    h1: 'First Night Collection',
    description:
      'Shop first night lingerie at Unwrap Her – bridal nightgowns, lace bodysuits and sets. Free shipping across India, discreet packaging.',
    intro:
      'A short list for one evening, so there is less to choose between. Long sheer nightgowns with lace bodices, corset sets, and lace bodysuits — the pieces brides most often pick for the first night, in ivory, red and wine. Each one is sold complete, with the thong or robe it is photographed with included rather than listed separately. Order a fortnight ahead if you can: it leaves room for an exchange if the size is wrong, which is free within seven days. Sizes S to XL, free shipping across India, and a plain outer box with no brand name for anyone whose parcels are opened by family.',
  },
  'gift-for-her': {
    title: 'Lingerie Gifts for Her | Unwrap Her',
    h1: 'Gifts for Her',
    description:
      'Lingerie gifts for her at Unwrap Her – sets, babydolls and night suits. Free shipping across India, discreet packaging, easy size exchange.',
    intro:
      'Pieces that work as a gift when you are not certain of the size. Night suits and babydolls are the safest — both are cut loose and forgiving, where a bra-and-thong set is not — and anything with adjustable ties or straps gives a size either way. If you are guessing, size up: an exchange is free within seven days and easier than a return. Every order arrives in a plain outer box with no brand name printed on it and no invoice inside, so it can be handed over as it comes. Free shipping across India, sizes S to XL, measurements on every product page.',
  },
  /**
   * Same products as the Role Play & Costume category, under a second URL.
   * Canonical points at the category so the two do not compete for the same
   * searches with half the standing each.
   */
  roleplay: {
    title: 'Roleplay Lingerie Costumes – Nurse, Maid & More | Unwrap Her',
    h1: 'Roleplay Collection',
    description:
      'Shop roleplay lingerie at Unwrap Her – nurse, maid and officer costume sets. Free shipping across India, discreet packaging, easy size exchange.',
    intro: CATEGORY_SEO['role-play-&-costume'].intro,
    canonicalTo: '/shop?category=role-play-%26-costume',
  },
};

/** The default /shop page, which is a page in its own right. */
export const SHOP_ALL_SEO: ShopSeoEntry = {
  title: 'Shop Lingerie & Nightwear Online in India | Unwrap Her',
  h1: 'Shop All Lingerie',
  description:
    'Shop lingerie and nightwear online in India at Unwrap Her – bridal sets, babydolls, bodysuits and night suits. Free shipping, discreet packaging.',
  intro:
    'The whole range in one place: bridal and honeymoon sets, babydolls, bodysuits, lace and body stockings, roleplay costumes and night suits, in silk, satin, lace and mesh. Sizes run S to XL with the measurements for each size on every product page, and an exchange is free within seven days if the fit is wrong — which is worth knowing before you guess. Shipping is free across India. Orders go out in a plain outer box with no brand name printed on it and no invoice inside, and the courier label says nothing about what the parcel holds; the invoice comes by email instead.',
};

/**
 * The SEO for a shop view, or null when this combination is a filtered slice
 * rather than a page of its own.
 *
 * Only a single category, or a single collection, with no other filter and
 * on the first page, counts as a page. Anything narrower — a colour, a
 * search, two categories, page three — is a view of one of those pages and
 * stays canonical to it.
 */
export function shopSeoFor({
  category,
  collection,
  subcategory,
  color,
  search,
}: {
  category?: string;
  collection?: string;
  subcategory?: string;
  color?: string;
  search?: string;
}): ShopSeoEntry | null {
  if (search?.trim() || subcategory?.trim() || color?.trim()) return null;

  const categoryKey = (category ?? '').trim().toLowerCase();
  const collectionKey = (collection ?? '').trim().toLowerCase();

  if (categoryKey && collectionKey) return null;
  // A comma-separated multi-select is not one of these pages.
  if (categoryKey.includes(',')) return null;

  if (categoryKey) return CATEGORY_SEO[decodeURIComponent(categoryKey)] ?? null;
  if (collectionKey) return COLLECTION_SEO[collectionKey] ?? null;
  return SHOP_ALL_SEO;
}

/** Every shop URL worth putting in the sitemap, highest value first. */
export const SHOP_SEO_URLS: string[] = [
  '/shop',
  ...Object.keys(CATEGORY_SEO).map(
    slug => `/shop?category=${encodeURIComponent(slug)}`
  ),
  ...Object.entries(COLLECTION_SEO)
    // A page whose canonical points elsewhere does not belong in a sitemap.
    .filter(([, entry]) => !entry.canonicalTo)
    .map(([slug]) => `/shop?collection=${slug}`),
];
