import { cacheLife, cacheTag } from 'next/cache';
import { SITE_URL } from '@/lib/brand';
import Link from 'next/link';

import { buildPageMetadata } from '@/lib/build-page-metadata';
import { getPageMetadata } from '@/server/page-metadata';
import {
  getCategoryCounts,
  getPaginatedProductsServer,
  getProductColours,
} from '@/server/products';
import { enrichProductsWithDisplayPrices } from '@/server/enrich-products';
import { getCategories } from '@/lib/server-data';
import { getCollection } from '@/server/collections';
import { DEFAULT_SHOP_SORT, resolveShopSort } from '@/lib/shop-sort';
import { shopSeoFor } from '@/lib/shop-seo';

import BrandTheme from '@/components/wireframe/brand-theme';
import WfFilterSidebar from '@/components/wireframe/wf-filter-sidebar';
import WfShopToolbar from '@/components/wireframe/wf-shop-toolbar';
import WfProductCard from '@/components/wireframe/wf-product-card';
import WfPagination from '@/components/wireframe/wf-pagination';
import WfTrustBar from '@/components/wireframe/wf-trust-bar';
import SearchTracker from '@/features/shop/components/search-tracker';

import { safe, toWfProducts } from '@/lib/wf-adapters';
import { sortByCategoryOrder } from '@/lib/category-order';
import brandConfig from '../../../brand.config.json';

/**
 * Metadata for whichever shop view this is.
 *
 * Every one of the thirteen category and collection URLs used to get this
 * function's one hardcoded title, description and `canonical: '/shop'` — the
 * canonical being the part that actually hurt, since it tells Google each of
 * them is a copy of /shop. Now the query string decides, and a page that is
 * genuinely a filtered slice (a colour, a search, page four) still points
 * back at the page it slices.
 */
export async function getShopMetadata(props: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = (await props?.searchParams) ?? {};
  const first = (value: string | string[] | undefined) =>
    (Array.isArray(value) ? value[0] : value)?.trim() ?? '';

  const category = first(params.category);
  const collection = first(params.collection).toLowerCase();
  const pageNumber = Math.floor(Number(first(params.page)));
  const page = Number.isSafeInteger(pageNumber) && pageNumber > 1 ? pageNumber : 1;

  const seo = shopSeoFor({
    category,
    collection,
    subcategory: first(params.subcategory),
    color: first(params.color),
    search: first(params.search),
  });

  /**
   * Page 2 is its own URL, not a copy of page 1.
   *
   * Pointing /shop?page=2 at /shop asks Google to drop it, and with it the
   * only route it has to the products that are only listed there.
   */
  const ownUrl = seo?.canonicalTo
    ?? (category
      ? `/shop?category=${encodeURIComponent(category)}`
      : collection
        ? `/shop?collection=${collection}`
        : '/shop');
  const canonical =
    page > 1 && !seo?.canonicalTo
      ? `${ownUrl}${ownUrl.includes('?') ? '&' : '?'}page=${page}`
      : ownUrl;

  const suffix = page > 1 ? ` – Page ${page}` : '';
  const cmsData = await getPageMetadata('shop');

  return buildPageMetadata('shop', seo ? null : cmsData, {
    title: seo ? `${seo.title}${suffix}` : `${brandConfig.identity.name} — Shop`,
    description: seo?.description ?? brandConfig.seo.description,
    canonical,
  });
}

const PAGE_SIZE = 12;

type ShopBodyProps = {
  page: number;
  sortKey: string;
  category: string;
  subcategory: string;
  color: string;
  search: string;
  collection: string;
};

export async function ShopBody({
  page,
  sortKey,
  category,
  subcategory,
  color,
  search,
  collection: collectionParam,
}: ShopBodyProps) {
  'use cache';
  cacheLife('days');
  cacheTag('products', 'categories', 'home-rows');

  const params = {
    category,
    subcategory,
    color,
    search,
    sort: sortKey,
  };

  // An unknown `sort` value falls back to Featured rather than 404ing or
  // passing an arbitrary field name through to the database.
  const sort = resolveShopSort(sortKey);
  /**
   * Any curated list the admin has made, not only the two built-in rows:
   * every collection is a HomeRow, so /shop?collection=honeymoon resolves the
   * same way /shop?collection=bestsellers always has.
   *
   * The key is shaped here rather than trusted — it reaches a database query,
   * and the backend rejects a key with no document behind it.
   */
  const collection = collectionParam || undefined;

  // Its title and tagline, for the heading and the crumb. Null for the two
  // built-in rows, which have no collection document of their own.
  const collectionMeta = collection ? await getCollection(collection) : null;

  /** What this collection is called on screen. */
  const collectionLabel =
    collectionMeta?.title ??
    (collection === 'bestsellers'
      ? 'Bestsellers'
      : collection === 'new-arrivals'
        ? 'New Arrivals'
        : collection
          ? collection.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
          : '');

  const filters = {
    category: params?.category?.trim() || undefined,
    subcategory: params?.subcategory?.trim() || undefined,
    color: params?.color?.trim() || undefined,
    // The header search box navigates to /shop?search=... . Without this the
    // param was dropped and every search returned the whole catalogue; the
    // backend already matches it against sku, title, description and keywords.
    search: params?.search?.trim() || undefined,
    homeRow: collection,
    sortBy: sort.sortBy,
    sortOrder: sort.sortOrder,
  };

  const isDefaultShop = page === 1 && sort.key === DEFAULT_SHOP_SORT.key &&
    !category && !subcategory && !color && !search && !collection;
  const [categories, colourFacet, categoryCounts, productsResult] = await Promise.all([
    safe(() => getCategories(), [] as any),
    safe(() => getProductColours(), [] as any),
    safe(() => getCategoryCounts(), [] as any),
    getPaginatedProductsServer(
      { limit: PAGE_SIZE, page, slim: true, ...filters },
      { retries: isDefaultShop ? 2 : 0 }
    ),
  ]);

  // If the catalogue is unavailable, keep the last successful prerender.
  if (!productsResult) {
    if (isDefaultShop) throw new Error('Unable to load the default shop catalogue');
    cacheLife('seconds');
  }

  const rawProducts = (productsResult?.data ?? []) as Array<Record<string, unknown>>;
  const enriched = await safe(
    () => enrichProductsWithDisplayPrices(rawProducts as any),
    rawProducts as any
  );
  const products = toWfProducts(enriched, PAGE_SIZE);

  const pagination = productsResult?.pagination ?? null;
  // The API's field is `totalProducts`; reading `total` always came back
  // undefined, so the toolbar reported the page size ("12 products") no matter
  // how many matched — very visible now that a colour filter can narrow it.
  const total = pagination?.totalProducts ?? products.length;
  const pages = pagination?.totalPages ?? Math.max(1, Math.ceil(total / PAGE_SIZE));

  const catList = Array.isArray(categories)
    ? categories
    : ((categories as any)?.result ?? (categories as any)?.data ?? []);

  const selectedCategories = filters.category?.split(',').filter(Boolean) ?? [];
  const selectedSubcategories = filters.subcategory?.split(',').filter(Boolean) ?? [];
  const selectedColours = filters.color?.split(',').filter(Boolean) ?? [];
  // Changing any filter drops back to page 1: page 4 of an unfiltered shop is
  // very often past the end of the filtered one.
  const filterHref = (
    categorySlugs: string[],
    subcategorySlugs: string[],
    colourSlugs: string[] = selectedColours
  ) => {
    const query = new URLSearchParams();
    if (collection) query.set('collection', collection);
    if (categorySlugs.length) query.set('category', categorySlugs.join(','));
    if (subcategorySlugs.length) query.set('subcategory', subcategorySlugs.join(','));
    if (colourSlugs.length) query.set('color', [...colourSlugs].sort().join(','));
    if (filters.search) query.set('search', filters.search);
    if (sort.key !== DEFAULT_SHOP_SORT.key) query.set('sort', sort.key);
    return query.size ? `/shop?${query.toString()}` : '/shop';
  };
  const filterLabel = (slug: string) =>
    slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  const activeNames = [...selectedSubcategories, ...selectedCategories];
  const colourLabel = (slug: string) =>
    colourFacet.find((c: { slug: string }) => c.slug === slug)?.name ?? filterLabel(slug);
  /**
   * The copy that makes this a page rather than a filtered view of one.
   *
   * Null for a colour, a search or a multi-select — those are slices, and
   * giving each of them its own H1 and paragraph would be writing pages for
   * URLs that should not be indexed in the first place.
   */
  const pageSeo = shopSeoFor({
    category: filters.category,
    collection,
    subcategory: filters.subcategory,
    color: filters.color,
    search: filters.search,
  });

  const heading = filters.search
    ? `Results for "${filters.search}"`
    : activeNames.length
      ? activeNames.map(filterLabel).join(', ')
      : collection
        ? collectionLabel
        : 'Shop All';

  const sidebarCategories = sortByCategoryOrder(
    catList as any[],
    c => c?.parent ?? c?.name ?? c?.title
  )
    .map(c => {
      const label = c?.parent ?? c?.name ?? c?.title;
      if (!label) return null;
      const slug = String(label).toLowerCase().replace(/\s+/g, '-');
      const active = selectedCategories.includes(slug);
      /**
       * A category is a single choice, not a tick box: picking one clears
       * every other filter and shows just that category. Stacking two
       * categories plus a colour produced a result set nobody asked for and
       * was hard to get back out of. Clicking the active one clears it.
       */
      const categoryHref = (slugs: string[]) => {
        // Deliberately not filterHref: that carries the search term and the
        // collection through, and "show that only" means neither survives.
        // Sort is kept — it is a view preference, not a filter.
        const query = new URLSearchParams();
        if (slugs.length) query.set('category', slugs.join(','));
        if (sort.key !== DEFAULT_SHOP_SORT.key) query.set('sort', sort.key);
        return query.size ? `/shop?${query.toString()}` : '/shop';
      };
      const href = active ? categoryHref([]) : categoryHref([slug]);
      return {
        label,
        href,
        /**
         * Counted by the backend with the same matcher the product list uses.
         *
         * This used to read the `products` array on the Category document, a
         * hand-kept list that nobody updates when a product is added, moved
         * or unpublished — so the sidebar said "Baby Doll (2)" over a page
         * showing five. Undefined when the facet is unavailable, which
         * renders no number at all rather than a wrong one.
         */
        count: (categoryCounts as { slug: string; count: number }[]).find(
          entry => entry.slug === slug
        )?.count,
        active,
      };
    })
    .filter(Boolean) as { label: string; href: string; count?: number; active?: boolean }[];

  const sidebarColours = (colourFacet as { name: string; slug: string; count: number }[])
    .map(c => {
      const active = selectedColours.includes(c.slug);
      const nextColours = active
        ? selectedColours.filter(value => value !== c.slug)
        : [...selectedColours, c.slug];
      return {
        label: c.name,
        href: filterHref(selectedCategories, selectedSubcategories, nextColours),
        count: c.count,
        active,
      };
    });

  const activeFilters = [
    ...selectedCategories.map(slug => ({
      label: filterLabel(slug),
      href: filterHref(selectedCategories.filter(value => value !== slug), selectedSubcategories),
    })),
    ...selectedSubcategories.map(slug => ({
      label: filterLabel(slug),
      href: filterHref(selectedCategories, selectedSubcategories.filter(value => value !== slug)),
    })),
    ...(filters.search
      ? [{
          label: `Search: ${filters.search}`,
          href: (() => {
            const q = new URLSearchParams();
            if (filters.category) q.set('category', filters.category);
            if (filters.subcategory) q.set('subcategory', filters.subcategory);
            if (filters.color) q.set('color', filters.color);
            if (collection) q.set('collection', collection);
            if (sort.key !== DEFAULT_SHOP_SORT.key) q.set('sort', sort.key);
            return q.size ? `/shop?${q.toString()}` : '/shop';
          })(),
        }]
      : []),
    ...selectedColours.map(slug => ({
      label: colourLabel(slug),
      href: filterHref(
        selectedCategories,
        selectedSubcategories,
        selectedColours.filter(value => value !== slug)
      ),
    })),
    ...(collection
      ? [{
          label: collectionLabel,
          href: (() => {
            const q = new URLSearchParams();
            if (filters.category) q.set('category', filters.category);
            if (filters.subcategory) q.set('subcategory', filters.subcategory);
            if (filters.color) q.set('color', filters.color);
            if (filters.search) q.set('search', filters.search);
            if (sort.key !== DEFAULT_SHOP_SORT.key) q.set('sort', sort.key);
            return q.size ? `/shop?${q.toString()}` : '/shop';
          })(),
        }]
      : []),
  ];

  const shopUrl = activeNames.length || collection
    ? `${SITE_URL}/shop?${new URLSearchParams(
        Object.fromEntries(
          Object.entries({
            category: filters.category,
            subcategory: filters.subcategory,
            collection,
          }).filter(
            ([, v]) => Boolean(v)
          ) as [string, string][]
        )
      ).toString()}`
    : `${SITE_URL}/shop`;

  const shopSchema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `${heading} — ${brandConfig.identity.name}`,
    url: shopUrl,
    numberOfItems: total,
  };

  /**
   * Home > Shop > this listing, for the breadcrumb line in a result.
   *
   * Only on a page that has its own identity: a colour filter or a search is
   * not a step in a hierarchy, and claiming it is one asks Google to show a
   * breadcrumb for a URL that should not be in the index.
   */
  const breadcrumbSchema = pageSeo
    ? {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Shop', item: `${SITE_URL}/shop` },
          ...(pageSeo.h1 && shopUrl !== `${SITE_URL}/shop`
            ? [{ '@type': 'ListItem', position: 3, name: heading, item: shopUrl }]
            : []),
        ],
      }
    : null;

  const hrefFor = (p: number) => {
    const q = new URLSearchParams();
    if (filters.category) q.set('category', filters.category);
    if (filters.subcategory) q.set('subcategory', filters.subcategory);
    if (filters.color) q.set('color', filters.color);
    if (filters.search) q.set('search', filters.search);
    if (collection) q.set('collection', collection);
    if (sort.key !== DEFAULT_SHOP_SORT.key) q.set('sort', sort.key);
    if (p > 1) q.set('page', String(p));
    const s = q.toString();
    return s ? `/shop?${s}` : '/shop';
  };

  return (
    <div className="wf">
      <BrandTheme />
      {/*
        A plain <script>, not next/script.

        next/script injects the element from the client runtime even at
        beforeInteractive, so the JSON-LD was simply absent from the HTML a
        crawler is served — the same bug already fixed on the product page
        and in the root layout. Literal markup is in the server HTML, which
        is the only copy that counts here.
      */}
      <script
        id="shop-schema"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbSchema ? [shopSchema, breadcrumbSchema] : shopSchema
          ).replace(/</g, '\\u003c'),
        }}
      />

      <div className="wf-wrap">
        <div className="wf-breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <Link href="/shop" prefetch={false}>Shop</Link>
          {(activeNames.length > 0 || collection) && (
            <>
              <span>/</span>
              {heading}
            </>
          )}
        </div>

        <div className="wf-shop-layout">
          <WfFilterSidebar
            categories={sidebarCategories}
            colours={sidebarColours}
            priceRange={{ min: 0, max: 5000 }}
          />

          <div>
            {/* The page is server-rendered, so this is the only thing on it
                that can report the search. Renders nothing. */}
            {filters.search && (
              <SearchTracker keyword={filters.search} resultsCount={total} />
            )}

            {/*
              One H1, naming the page.

              Every shop view shipped without one: the only text describing
              what you were looking at was the breadcrumb tail, which is not
              a heading. A page with no H1 gives search nothing to match a
              query like "babydoll nightwear" against, however many babydolls
              are on it. The filtered views keep the plain heading they had.
            */}
            <h1 className="wf-shop-title">{pageSeo?.h1 ?? heading}</h1>

            <WfShopToolbar count={total} sortKey={sort.key} activeFilters={activeFilters} />

            {products.length > 0 ? (
              <div className="wf-product-grid">
                {products.map((p, i) => (
                  // The first two: a phone shows two cards per row, so these
                  // are the images the LCP is measured on.
                  <WfProductCard key={p.id} product={p} priority={i < 2} />
                ))}
              </div>
            ) : (
              <p style={{ color: 'var(--wf-ink-soft)', padding: '40px 0' }}>
                No products to show yet.
              </p>
            )}

            <WfPagination
              page={page}
              pages={pages}
              hrefFor={hrefFor}
              nofollow={Boolean(filters.color || filters.search || sort.key !== DEFAULT_SHOP_SORT.key)}
            />

            {/*
              Below the grid, not above it.

              The paragraph exists so the page says something in words —
              thirteen category pages that differ only in which photographs
              they show are, to a crawler, thirteen copies of each other. It
              goes under the products because a shopper came to see the
              products, and only page one carries it: page four of a category
              repeating the same hundred words is duplication, not content.
            */}
            {pageSeo && page === 1 && (
              <section className="wf-shop-intro">
                <p>{pageSeo.intro}</p>
              </section>
            )}
          </div>
        </div>
      </div>

      <WfTrustBar />
    </div>
  );
}
