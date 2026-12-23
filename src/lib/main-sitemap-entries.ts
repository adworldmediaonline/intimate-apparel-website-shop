import type { MetadataRoute } from 'next';
import { getAbsoluteUrl } from '@/lib/site-url';

/**
 * Static marketing / legal URLs for the root sitemap.xml (product URLs live
 * under /product/sitemap/).
 *
 * /terms, /privacy-policy, /shipping and /returns are deliberately absent:
 * they carry `noindex, follow`, and a sitemap is a request to index. Listing
 * a page you have asked Google not to index is the contradiction that makes
 * it distrust the rest of the file. Their footer links are unchanged, so
 * they are still reachable and still pass link equity.
 */
export const getMainSitemapEntries = (): MetadataRoute.Sitemap => [
  {
    url: getAbsoluteUrl('/'),
    changeFrequency: 'weekly',
    priority: 1,
  },
  {
    url: getAbsoluteUrl('/shop'),
    changeFrequency: 'daily',
    priority: 0.9,
  },
  {
    url: getAbsoluteUrl('/about'),
    changeFrequency: 'monthly',
    priority: 0.6,
  },
  {
    url: getAbsoluteUrl('/size-guide'),
    changeFrequency: 'monthly',
    priority: 0.6,
  },
  {
    url: getAbsoluteUrl('/faq'),
    changeFrequency: 'monthly',
    priority: 0.6,
  },
  {
    url: getAbsoluteUrl('/contact'),
    changeFrequency: 'monthly',
    priority: 0.6,
  },
];
