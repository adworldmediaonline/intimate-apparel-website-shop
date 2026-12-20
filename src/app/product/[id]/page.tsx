import { notFound, permanentRedirect } from 'next/navigation';
import brand, { BRAND_NAME, CURRENCY, SITE_URL } from '@/lib/brand';
import ProductDetailsContent from '@/components/version-tsx/product-details/product-details-content';
import RelatedProductsServer from '@/components/version-tsx/product-details/related-products-server';
import { RelatedProductsSkeleton } from '@/components/version-tsx/product-details/related-products-skeleton';
import { ProductContentSkeleton } from '@/components/version-tsx/product-details/product-content-skeleton';
import { BreadcrumbShell } from '@/components/version-tsx/product-details/breadcrumb-shell';
import { BreadcrumbDynamicContent } from '@/components/version-tsx/product-details/breadcrumb-dynamic-content';
import parentCategoryModified from '@/lib/parentCategory';
import {
  getProductImageUrlsForSchema,
  type ProductWithImageMeta,
} from '@/lib/product-image';
import { metaDescription, pageTitle, plainText } from '@/lib/meta-text';
import { isOutOfStock } from '@/lib/product-stock';
import { defaultVariantImages } from '@/lib/product-variants';
import { sortByCategoryOrder } from '@/lib/category-order';
import { getCategories } from '@/lib/server-data';
import { getProductForSchema } from '@/server/products';
import {
  getProductSitemapPage,
  PRODUCT_SITEMAP_PAGE_SIZE,
} from '@/server/sitemap-data';
import { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import BrandTheme from '@/components/wireframe/brand-theme';
import WfPdpGallery from '@/components/wireframe/wf-pdp-gallery';
import { VariantMediaProvider } from '@/components/wireframe/wf-variant-media';
import WfPdpAccordions from '@/components/wireframe/wf-pdp-accordions';
import WfPdpBuyBox from '@/components/wireframe/wf-pdp-buybox';
import WfOtherProducts from '@/components/wireframe/wf-other-products';
import WfReviews from '@/components/wireframe/wf-reviews';
import WfSectionHead from '@/components/wireframe/wf-section-head';
import WfStars from '@/components/wireframe/wf-stars';
import { getPaginatedProductsServer, getRelatedProducts } from '@/server/products';
import { safe, toWfProducts } from '@/lib/wf-adapters';
import {
  trimImageMeta,
  trimProductForClient,
  trimReviewsForClient,
} from '@/lib/trim-for-client';
import { wfAssurances } from '@/lib/wf-content';



/**
 * Prerender every product page at build time.
 *
 * This is REQUIRED for SEO: a dynamic `/product/[id]` route under PPR otherwise serves
 * a generic static shell (no real product), so the per-product metadata (og:image/title)
 * and Product JSON-LD only exist in the streamed/JS portion — invisible to view-source /
 * Schema.org validator / non-JS crawlers. Prerendering bakes them into the static HTML.
 *
 * Under `cacheComponents`, caching/revalidation is controlled by `'use cache'` +
 * `cacheLife('hours')` in `getProductForSchema` (not route segment configs, which
 * cacheComponents rejects). Products not in this list still render on demand, and the
 * `product-schema` cache tag lets admin edits force an immediate refresh.
 */
export async function generateStaticParams(): Promise<{ id: string }[]> {
  let slugs: string[] = [];
  try {
    const { data } = await getProductSitemapPage(1, PRODUCT_SITEMAP_PAGE_SIZE);
    slugs = data
      .map((product) => product.slug)
      .filter((slug): slug is string => Boolean(slug));
  } catch (error) {
    console.error('generateStaticParams (product) failed:', error);
  }

  // cacheComponents requires generateStaticParams to return at least one result.
  // If the API returns nothing (e.g. unreachable during a local build), fall back to a
  // single known slug so the build still validates; real products are prerendered on
  // Vercel where the API is reachable, and unknown slugs render on demand.
  if (slugs.length === 0) {
    return [{ id: 'placeholder-product' }];
  }

  return slugs.map((slug) => ({ id: slug }));
}

const toAbsoluteUrl = (url: string): string =>
  url.startsWith('http') ? url : `${SITE_URL}${url.startsWith('/') ? '' : '/'}${url}`;

const toProductLdScriptDomId = (slugOrId: string): string => {
  const base = slugOrId
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return `product-schema-${base || 'item'}`;
};

/**
 * Build the schema.org/Product JSON-LD object from a raw product.
 * Pure function (no request/dynamic APIs) so it can run inside the cached schema
 * path and be prerendered into the static HTML shell.
 */
const buildProductSchema = (
  product: Record<string, unknown>
): Record<string, unknown> => {
  const slug = (product as { slug?: string }).slug || (product._id as string);
  const productUrl = `${SITE_URL}/product/${slug}`;

  const productForImages: ProductWithImageMeta = {
    title: (product as { title?: string }).title ?? '',
    img: (product as { img?: string }).img,
    image: (product as { image?: ProductWithImageMeta['image'] }).image,
    imageURLs: (product as { imageURLs?: string[] }).imageURLs,
    imageURLsWithMeta: (product as {
      imageURLsWithMeta?: ProductWithImageMeta['imageURLsWithMeta'];
    }).imageURLsWithMeta,
  };

  const imageSrcs = getProductImageUrlsForSchema(productForImages, toAbsoluteUrl);

  const description = (product as { description?: string }).description
    ? String((product as { description?: string }).description)
        .replace(/<[^>]*>/g, '')
        .trim()
    : '';

  const price =
    (product as { finalPriceDiscount?: number }).finalPriceDiscount ??
    (product as { displayPrice?: number }).displayPrice ??
    (product as { price?: number }).price ??
    0;

  const reviews =
    (
      product as {
        reviews?: Array<{
          rating?: number;
          comment?: string;
          createdAt?: string;
          userId?: { name?: string };
          guestName?: string;
        }>;
      }
    ).reviews ?? [];
  const reviewCount = reviews.length;
  const avgRating =
    reviewCount > 0
      ? reviews.reduce((sum, r) => sum + (r.rating ?? 0), 0) / reviewCount
      : 0;

  /**
   * The newest few reviews, not all of them.
   *
   * Every review was serialised into this page twice — once in the ld+json
   * script, once again in the RSC payload that rebuilds it — and on a product
   * with 84 of them that is 20 KB of the 21.7 KB block, roughly 40 KB on
   * every single page view, paid for on every crawl.
   *
   * Nothing is lost in search: `aggregateRating` below carries the real
   * average and the real count, and that is what draws the stars. The
   * `review` entries are optional, and Google reads a sample rather than a
   * complete archive. The page itself still shows them all — this trims the
   * machine-readable copy, not what a shopper sees.
   */
  const SCHEMA_REVIEW_LIMIT = 5;

  const schemaReviews = reviews.slice(0, SCHEMA_REVIEW_LIMIT).map((r) => {
    const authorName =
      (r.userId && typeof r.userId === 'object' && 'name' in r.userId
        ? (r.userId as { name?: string }).name
        : null) ??
      r.guestName ??
      'Customer';
    const datePublished = r.createdAt
      ? new Date(r.createdAt).toISOString().slice(0, 10)
      : undefined;
    return {
      '@type': 'Review' as const,
      author: { '@type': 'Person' as const, name: authorName },
      ...(datePublished && { datePublished }),
      reviewRating: {
        '@type': 'Rating' as const,
        ratingValue: String(r.rating ?? 0),
        bestRating: '5',
        worstRating: '1',
      },
      ...(r.comment && { reviewBody: r.comment }),
    };
  });

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: (product as { title?: string }).title ?? '',
    ...(imageSrcs.length > 0 && { image: imageSrcs }),
    ...(description && { description }),
    ...((product as { sku?: string }).sku && {
      sku: (product as { sku?: string }).sku,
    }),
    brand: { '@type': 'Brand', name: BRAND_NAME },
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: CURRENCY,
      price: String(price.toFixed(2)),
      availability: isOutOfStock(product)
        ? 'https://schema.org/OutOfStock'
        : 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
      /*
        Shipping and returns, stated in the offer.
        Merchant listings that leave these out get "Shipping: not specified"
        in the result, and a shopper comparing two listings reads that as a
        cost. The figures match /shipping and /returns: free delivery across
        India, dispatch same or next day, 2-7 days in transit, and a 7-day
        free return window by post. Changing the policy means changing both.
      */
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingRate: {
          '@type': 'MonetaryAmount',
          value: '0',
          currency: CURRENCY,
        },
        shippingDestination: {
          '@type': 'DefinedRegion',
          addressCountry: 'IN',
        },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: {
            '@type': 'QuantitativeValue',
            minValue: 0,
            maxValue: 1,
            unitCode: 'DAY',
          },
          transitTime: {
            '@type': 'QuantitativeValue',
            minValue: 2,
            maxValue: 7,
            unitCode: 'DAY',
          },
        },
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'IN',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 7,
        returnMethod: 'https://schema.org/ReturnByMail',
        returnFees: 'https://schema.org/FreeReturn',
      },
    },
    ...(reviewCount > 0 && {
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: String(avgRating.toFixed(1)),
        reviewCount: String(reviewCount),
        bestRating: '5',
        worstRating: '1',
      },
    }),
    ...(schemaReviews.length > 0 && { review: schemaReviews }),
  };
};

/**
 * Renders the Product JSON-LD into the server HTML.
 *
 * Data comes from the cached `getProductForSchema` (no `connection()`, no per-request
 * work) so the schema body is FULLY INLINED in the HTML — fixing the production bug
 * where the `<script>` element existed but its body was empty (a streamed flight
 * placeholder), which made the Schema.org validator report no Product schema.
 *
 * The `<script>` is plain literal markup, so a spec-compliant HTML parser (Schema.org
 * validator / Googlebot raw-HTML pass / view-source) reads it WITHOUT executing JS —
 * verified with jsdom (runScripts disabled) finding `@type: Product`.
 */
/**
 * Home > Category > Product, for the result's breadcrumb line.
 *
 * Without it Google shows the bare URL path under the title, so a product
 * result read `unwrapher.com › product › midnight-maid-sheer-babydoll...`.
 * It mirrors the breadcrumb the page already renders; the product itself is
 * the last item and carries no link, per the spec.
 */
const buildBreadcrumbSchema = (
  product: Record<string, unknown>
): Record<string, unknown> | null => {
  const title = (product as { title?: string }).title;
  if (!title) return null;

  const slug = (product as { slug?: string }).slug || (product._id as string);
  const categoryName = (product as { category?: { name?: string } }).category?.name ?? '';
  const categorySlug = parentCategoryModified(categoryName);

  const items: Array<Record<string, unknown>> = [
    { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
  ];

  if (categoryName && categorySlug) {
    items.push({
      '@type': 'ListItem',
      position: items.length + 1,
      name: categoryName,
      item: `${SITE_URL}/shop?category=${categorySlug}`,
    });
  }

  items.push({ '@type': 'ListItem', position: items.length + 1, name: title });

  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items,
  };
};

async function ProductSchemaScript({ id }: { id: string }) {
  const product = await getProductForSchema(id);
  if (!product) return null;
  const slug = (product as { slug?: string }).slug || product._id;
  const breadcrumb = buildBreadcrumbSchema(product);
  // One script holding both graphs, rather than two elements: a JSON-LD array
  // is read exactly like separate blocks and keeps the existing script id,
  // which the gallery's own tests look for.
  const payload = breadcrumb
    ? [buildProductSchema(product), breadcrumb]
    : buildProductSchema(product);
  const jsonLd = JSON.stringify(payload).replace(
    /</g,
    '\\u003c'
  );
  return (
    <script
      id={toProductLdScriptDomId(String(slug))}
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLd }}
    />
  );
}

export const generateMetadata = async (props: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> => {
  const params = await props.params;
  // Use the CACHED fetch (not no-store) so metadata is prerenderable into the static
  // shell <head> — otherwise og:image/title get deferred out of the HTML Vercel serves.
  const product = await getProductForSchema(params.id);

  if (!product) {
    return {
      title: `Product Not Found | ${BRAND_NAME}`,
      // Next injects its own noindex when the page below calls notFound()
      // mid-stream; this states it in the page's own metadata too, so the
      // tag is there whichever copy of the head a crawler reads.
      robots: { index: false, follow: true },
      description: 'The requested product could not be found.',
    };
  }

  const seo = product?.seo;

  /*
    Trimmed at a word, not at the 160th character.
    `.slice(0, 160)` left 21 live product pages ending mid-word, which is the
    one thing that makes Google throw the description away and write its own.
  */
  const ogDescription = metaDescription(
    seo?.metaDescription ||
      product.description ||
      `Shop ${product.title} at ${brand.identity.name}. ${brand.identity.tagline}.`
  );

  /*
    "{Product} | Unwrap Her" — the brand belongs in the result.
    Titles were the bare product name, so nothing in the snippet said whose
    shop it was. The suffix is dropped rather than cut when the name is
    already long enough to fill a result, and a CMS title that names the
    brand itself is left exactly as the admin wrote it.
  */
  const rawTitle = plainText(seo?.metaTitle || product.title || '');
  const title = rawTitle.toLowerCase().includes(BRAND_NAME.toLowerCase())
    ? rawTitle
    : pageTitle(rawTitle, BRAND_NAME);

  /**
   * og:image MUST be the product's real, full absolute image URL (e.g. the raw
   * Cloudinary URL) — never a `/_next/image` optimizer URL or a relative path,
   * otherwise crawlers (Googlebot, social scrapers) can't fetch the product image.
   * We take the raw stored URL (`image.url` / `img`) directly and force it absolute.
   */
  const rawOgImage =
    (product as { image?: { url?: string } }).image?.url ??
    (product as { img?: string }).img ??
    '';
  const ogImageUrl = rawOgImage ? toAbsoluteUrl(rawOgImage) : '';
  const ogImageAlt =
    (product as { image?: { altText?: string; title?: string } }).image?.altText ??
    (product as { image?: { title?: string } }).image?.title ??
    product.title ??
    '';

  return {
    metadataBase: new URL(SITE_URL),
    title,
    description: ogDescription,
    keywords: seo?.metaKeywords || '',
    alternates: {
      canonical: `/product/${product.slug}`,
    },
    openGraph: {
      url: `${SITE_URL}/product/${product.slug}`,
      title: product.title ?? '',
      description: ogDescription,
      ...(ogImageUrl && {
        images: [
          {
            url: ogImageUrl,
            secureUrl: ogImageUrl,
            width: 1200,
            height: 630,
            alt: ogImageAlt,
          },
        ],
      }),
    },
    twitter: {
      card: 'summary_large_image',
      title: product.title ?? '',
      description: ogDescription,
      ...(ogImageUrl && { images: [ogImageUrl] }),
    },
  };
};

export default async function ProductDetailsPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;

  /**
   * Decide existence here, before anything streams.
   *
   * ProductBody called notFound() too, from inside a <Suspense> boundary,
   * where it could not even reach the right UI in time. Hoisting it is the
   * pattern Next documents for getting a real 404 status.
   *
   * It does not get one here, and cannot: `cacheComponents` is on, so this
   * route is partially prerendered and its fallback shell commits 200 before
   * the page body runs. Verified against a local production build — an
   * unknown slug answers 200. What the response does carry is
   * `<meta name="robots" content="noindex">`, injected by Next for exactly
   * this case and repeated by our own not-found metadata, so the URL is
   * dropped from the index rather than filed as a duplicate. That is the
   * outcome the soft-404 fix was after.
   *
   * A true 404 status would mean rejecting the request in `proxy.ts` before
   * the page renders, which puts a middleware invocation on every product
   * view — a real line on the Vercel bill for a header that no longer
   * changes what Google does with the page.
   *
   * The same read happens in generateMetadata and in ProductSchemaScript;
   * getProductForSchema is a cached function, so this is the same cache
   * entry, not a third request, and the shell stays prerenderable.
   */
  const product = await getProductForSchema(id);

  /**
   * An old URL still answers, from the current address.
   *
   * The API resolves a retired slug through `previousSlugs`; the page must
   * not stay on it, or the same product sits at two addresses and the
   * ranking splits between them. 301 so the old URL's standing carries over.
   * A 24-hex id is a lookup by id, not a stale slug, and is left alone.
   */
  if (product?.slug && id !== product.slug && !/^[a-f\d]{24}$/i.test(id)) {
    permanentRedirect(`/product/${product.slug}`);
  }

  if (!product) {
    notFound();
  }

  return (
    <div className="wf">
      <BrandTheme />
      {/*
        og:type, written as markup rather than through `metadata`.

        Open Graph tags are keyed by `property`, and Next's `other` field
        emits `name` instead — Facebook tolerates that, Pinterest and Google
        do not reliably. `openGraph.type` cannot carry it either: its type
        union covers website, article, book, profile and the music and video
        kinds, with no product. React hoists a meta element rendered here
        into <head>, which leaves exactly one correctly-keyed tag.

        Worth the detour because og:type=product is what lets a share card
        show a price and an availability at all; `type` is left off the
        openGraph object in generateMetadata so there is no second tag.
      */}
      <meta property="og:type" content="product" />

      {/* Product JSON-LD, inlined server-side so non-JS crawlers see it. */}
      <ProductSchemaScript id={id} />
      <Suspense fallback={<ProductContentSkeleton />}>
        <ProductBody id={id} />
      </Suspense>
    </div>
  );
}

/**
 * Editorial product layout (wireframe design 2), with the two changes the client
 * asked for in wireframe/final.md:
 *   1. Description / Fabric & Care / How to Use / Shipping & Returns are accordions
 *      in the LEFT column, under the gallery — not in the buy column.
 *   2. "Frequently Bought Together" is replaced by "Other Products You Can Choose".
 */
async function ProductBody({ id }: { id: string }) {
  /**
   * Trimmed once, here, so everything derived below inherits it.
   *
   * The gallery, the variant media and the buy box all build from this object,
   * and each of them serialises what it is given into the page. Doing the trim
   * at one of those boundaries left the `link` on every image alive in the
   * other two — 185 copies of a URL nothing reads.
   */
  const product = trimImageMeta(
    (await getProductForSchema(id)) as Record<string, any> | null
  );

  /**
   * Reached through an old slug: the API still resolves it from
   * `previousSlugs`, but the page should not stay on the retired URL. A
   * permanent redirect passes the search ranking on to the current one and
   * leaves a single canonical address for the product.
   */
  if (product?.slug && id !== product.slug && !/^[a-f\d]{24}$/i.test(id)) {
    permanentRedirect(`/product/${product.slug}`);
  }

  /**
   * A real 404, not a 200 carrying the words "not found". This covers a
   * deleted product and, now that the API hides drafts from the public
   * route, an unpublished one reached by its link — both should tell a
   * crawler the page is gone rather than have it index an empty shell.
   */
  if (!product) {
    notFound();
  }

  // Same-category first; fall back to the wider catalogue, since a small store
  // often has only one product per category and this block is "other products
  // you can choose", not strictly "related".
  const categories = await safe(() => getCategories(), [] as any);
  const categoryList = Array.isArray(categories)
    ? categories
    : ((categories as any)?.result ?? (categories as any)?.data ?? []);
  // The codebase carries two slug conventions — `parentCategoryModified` turns
  // "&" into "and", the shop's filter links keep the "&". Both resolve on the
  // backend, but the strip has to compare like with like to know which pill is
  // current, so it derives its own key from the name on both sides.
  const related = await safe(() => getRelatedProducts(product._id), [] as any);
  let others = toWfProducts(related, 8);
  if (others.length === 0) {
    const wider = await safe(
      // `slim` drops productConfigurations, which the code that fetches it
      // measures at ~94% of the payload. These twelve are rendered as cards
      // by toWfProducts below, so the full shape was serialised into the page
      // and then thrown away.
      () => getPaginatedProductsServer({ limit: 12, page: 1, slim: true }),
      null as any
    );
    others = toWfProducts(wider?.data ?? [], 12).filter(p => p.id !== String(product._id)).slice(0, 8);
  }

  const categorySlug = parentCategoryModified(product.category?.name ?? '');
  const categoryName = categorySlug
    .replace(/-/g, ' ')
    .split(' ')
    .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  // The gallery's server render must be what the buy box will ask for on
  // hydration, otherwise the page paints the product's default photograph and
  // then visibly swaps to the selected colour's. `defaultVariantImages` is the
  // same function the grid's cards use, so all three agree.
  const productImages: string[] = [
    product.img,
    ...(Array.isArray(product.imageURLs)
      ? product.imageURLs.map((i: any) => i?.img ?? i).filter(Boolean)
      : []),
  ].filter(Boolean);
  const variantImages = defaultVariantImages(product);
  const images: string[] = variantImages.length ? variantImages : productImages;

  const price = Number(product.finalPriceDiscount ?? product.price ?? 0);
  const marked = Number(product.updatedPrice ?? product.price ?? 0);
  const outOfStock = isOutOfStock(product as any);
  /**
   * Rating averaged from the reviews themselves.
   *
   * It used to read `product.rating`, a field no product in the catalogue
   * actually carries — all 164 of them have it unset — so the real rating
   * was always undefined and the synthetic one always won. Averaging the
   * populated review documents is the only source that reflects what the
   * admin holds. Falls back to the stored field if one is ever written.
   */
  const reviewDocs = (Array.isArray(product.reviews) ? product.reviews : []) as Array<
    { rating?: number } | string
  >;
  const ratedReviews = reviewDocs.filter(
    (r): r is { rating?: number } =>
      typeof r === 'object' && r !== null && typeof r.rating === 'number'
  );
  const realReviewCount = reviewDocs.length;
  const realRating =
    ratedReviews.length > 0
      ? ratedReviews.reduce((sum, r) => sum + (r.rating ?? 0), 0) / ratedReviews.length
      : typeof product.rating === 'number'
        ? product.rating
        : undefined;

  /**
   * SYNTHETIC ratings, used until real reviews exist.
   *
   * No product has reviews yet, so the rating row would never render. These
   * figures are invented, seeded from the product id so each product keeps
   * the same numbers on every visit rather than shuffling per request —
   * a star count that changes on refresh is worse than none.
   *
   * They are NOT fed to the Product JSON-LD above, which still uses
   * `reviews` only: publishing fabricated aggregateRating to Google is
   * structured-data abuse and risks a manual action on the whole domain.
   *
   * To make real: delete this and pass realRating / realReviewCount.
   */
  /**
   * Real reviews only.
   *
   * These were a hash of the product id dressed up as a rating — every page
   * claimed 4.2-4.9 stars and a few hundred reviews that did not exist. The
   * count is now whatever the admin actually holds, and the block below
   * renders nothing at zero rather than inventing a number.
   */
  const rating = realRating;
  const reviewCount = realReviewCount;

  // Accordion content comes from the product where present, and is simply
  // omitted when the field is empty — no invented copy.
  const accordions = [
    product.description && { title: 'Description', body: String(product.description) },
    // "Ingredients" came from the beauty catalogue this layout was copied from.
    // `additionalInformation` here is fabric, care and measurements.
    product.additionalInformation?.length && {
      title: 'Fabric & Care',
      bullets: product.additionalInformation.map((a: any) =>
        [a?.key, a?.value].filter(Boolean).join(': ')
      ),
    },
    product.howToUse && { title: 'How to Use', body: String(product.howToUse) },
    {
      title: 'Shipping & Returns',
      body: 'Dispatched within 24 hours. Easy 7-day returns on unopened items.',
    },
  ].filter(Boolean) as { title: string; body?: string; bullets?: string[] }[];

  return (
    <>
      <div className="wf-wrap">
        <div className="wf-breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <Link href={`/shop?category=${categorySlug}`}>{categoryName || 'Shop'}</Link>
          <span>/</span>
          {product.title}
        </div>

        {/* Wraps both grid columns so a colour picked in the buy box can swap the
            gallery, which sits in the other column. */}
        <VariantMediaProvider>
        <div className="wf-pdp">
          {/* LEFT: gallery only, pinned while the buy column scrolls past it.
              Sticking is scoped to the `.wf-pdp` grid, so the gallery releases
              exactly at the "You may also like" section below. */}
          <div className="wf-pdp-media">
            <WfPdpGallery
              images={images}
              title={product.title}
              badge={marked > price ? 'Sale' : undefined}
            />
          </div>

          {/* RIGHT: buy column, with the detail panels beneath it */}
          <div className="wf-pdp-info">
            {/* The category label that used to sit above the title is gone —
                the breadcrumb above already says where you are, and on a
                phone it was a wasted line before the thing being sold. */}
            {/* Stock reads as a badge beside the title rather than a line of
                its own, so availability is seen with the product name and
                costs no extra row on a phone.

                The badge sits NEXT TO the h1, not inside it: the heading is
                what search treats as the page's subject, and "Midnight Maid
                Babydoll In Stock" is not the name of anything. Visually the
                two are unchanged — the wrapper below reproduces the inline
                flow the span had inside the heading. */}
            <div className="wf-pdp-title-row">
              <h1 className="wf-pdp-title">{product.title}</h1>
              <span className={`wf-stock-badge${outOfStock ? ' out' : ''}`}>
                {outOfStock ? 'Out of Stock' : 'In Stock'}
              </span>
            </div>
            {/* Between the title and the SKU: social proof is read right
                after the product name, before the price is weighed. Hidden
                entirely with no reviews — an empty "0 reviews" pill is worse
                than nothing, and inventing a number is what this replaced. */}
            {reviewCount > 0 && rating !== undefined && (
              <div className="wf-pdp-rating">
                <WfStars rating={rating} /> {rating.toFixed(1)} ·{' '}
                <a href="#reviews">
                  {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
                </a>
              </div>
            )}

            {/* Shoppers quote the SKU when they contact us, and it is what the
                shop search matches on. */}
            {product.sku && <div className="wf-pdp-sku">SKU: {product.sku}</div>}

            <WfPdpBuyBox
              /* Everything handed to a client component is serialised into
                 the page. This box reads _id, sku, quantity and the pricing
                 fields — not the 84 reviews the product document carries, nor
                 the `link` on each of its 51 image-meta objects.
                 See lib/trim-for-client.ts. */
              product={trimProductForClient(product)}
              price={price}
              markedPrice={marked > price ? marked : undefined}
              outOfStock={outOfStock}
              taxNote="Inclusive of all taxes"
              assurances={wfAssurances}
              stickyTitle={product.title}
              stickyImage={images[0]}
            />

            <WfPdpAccordions items={accordions} />
          </div>
        </div>
        </VariantMediaProvider>
      </div>

      {/* Renamed from "Frequently Bought Together" per final.md */}
      <WfOtherProducts products={others} />

      {/* Always rendered, not only when a review exists: the section is
          also the only way to leave one, and a product with no reviews is
          exactly the product that needs the first. The star breakdown is
          counted from the reviews rather than assumed to be all five. */}
      <section
        className="wf-section"
        id="reviews"
        style={{ background: 'var(--wf-paper)', borderTop: '1px solid var(--wf-line)' }}
      >
        <div className="wf-wrap">
          <WfSectionHead eyebrow="What people say" title="Customer Reviews" center />
          <WfReviews
            productId={String(product._id)}
            /* The eight fields this section reads, not the whole document:
               84 reviews ship with every view of this page. */
            reviews={trimReviewsForClient(reviewDocs) as never}
          />
        </div>
      </section>

    </>
  );
}
