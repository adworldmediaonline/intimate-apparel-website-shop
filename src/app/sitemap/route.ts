import { NextResponse } from 'next/server';
import { getMainSitemapEntries } from '@/lib/main-sitemap-entries';
import { serializeUrlsetXml } from '@/lib/serialize-main-sitemap-xml';
import { SHOP_SEO_URLS } from '@/lib/shop-seo';
import { getSiteUrl } from '@/lib/site-url';
import {
  getProductSitemapPage,
  PRODUCT_SITEMAP_PAGE_SIZE,
} from '@/server/sitemap-data';

/**
 * Served at `/sitemap.xml` via `rewrites()` (same rationale as `/robots`).
 *
 * The product URLs are listed here as well as at /product/sitemap/0.xml.
 *
 * Both are in robots.txt, so a crawler following robots finds the products
 * either way — but sitemap.xml is the file anyone checks by hand, and the one
 * people paste into Search Console, and it listed eight marketing pages and
 * no products at all. "The products are in the other sitemap" is a true
 * answer that nobody reads. Duplicating a URL across two sitemaps is
 * explicitly allowed and changes nothing about how it is indexed.
 *
 * One page is fetched: PRODUCT_SITEMAP_PAGE_SIZE is 50,000, the per-file
 * limit, so a second page means a catalogue far past the point where this
 * file should be an index instead.
 */
export const GET = async () => {
  const siteUrl = getSiteUrl();
  const { data } = await getProductSitemapPage(1, PRODUCT_SITEMAP_PAGE_SIZE).catch(() => ({
    // An unreachable API must not take the whole sitemap down with it: the
    // static pages are worth serving on their own.
    data: [] as Awaited<ReturnType<typeof getProductSitemapPage>>['data'],
  }));

  const products = data.map((product) => {
    const lastModified = product.updatedAt ? new Date(product.updatedAt) : undefined;
    return {
      url: `${siteUrl}/product/${product.slug}`,
      lastModified:
        lastModified && !Number.isNaN(lastModified.getTime()) ? lastModified : undefined,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    };
  });

  /**
   * The newest product edit, which is also when every shop listing last
   * changed: a category page is its products, so a catalogue edit is the
   * only thing that can change what the page shows.
   *
   * The static marketing and legal pages deliberately carry no lastmod.
   * Google drops the lastmod of a whole sitemap it finds unreliable, so a
   * made-up date on /terms would cost the products their real ones.
   */
  const shopLastModified = products.reduce<Date | undefined>((newest, product) => {
    if (!product.lastModified) return newest;
    return !newest || product.lastModified > newest ? product.lastModified : newest;
  }, undefined);

  /**
   * The filtered shop views that have their own title, H1 and copy.
   *
   * They were reachable but unlisted, so the only way in was the sidebar.
   * '/shop' itself is already in the static entries.
   */
  const shopPages = SHOP_SEO_URLS.filter(path => path !== '/shop').map(path => ({
    url: `${siteUrl}${path}`,
    lastModified: shopLastModified,
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }));

  const xml = serializeUrlsetXml([...getMainSitemapEntries(), ...shopPages, ...products]);

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
};
