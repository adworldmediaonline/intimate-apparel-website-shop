import type { PageMetadata } from '@/server/page-metadata';
import brand from '@/lib/brand';
import { metaDescription } from '@/lib/meta-text';

const DEFAULT_METADATA_BASE = new URL('https://unwrapher.com');

/**
 * The share card, for every page built through here.
 *
 * There were no og: or twitter: tags on the home page or on any CMS page at
 * all, so a link pasted into WhatsApp or Facebook showed a bare URL with no
 * picture and no title — on a shop whose traffic arrives mostly through
 * Instagram and WhatsApp.
 *
 * JPEG rather than the WebP beside it: Facebook reads WebP, WhatsApp is
 * unreliable with it, and the share card is worth 35 KB more to work
 * everywhere. 1200x630 is the size both platforms crop to.
 */
const OG_IMAGE = '/assets/img/logo/og-image.jpg';

const shareTags = (
  title: string,
  description: string,
  canonical: string,
  image?: string
) => {
  const url = new URL(canonical || '/', DEFAULT_METADATA_BASE).toString();
  const imageUrl = new URL(image || OG_IMAGE, DEFAULT_METADATA_BASE).toString();

  return {
    openGraph: {
      type: 'website' as const,
      url,
      siteName: brand.identity.name,
      title,
      description,
      locale: 'en_IN',
      images: [{ url: imageUrl, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: 'summary_large_image' as const,
      title,
      description,
      images: [imageUrl],
    },
  };
};

export interface PageMetadataDefaults {
  title: string;
  description?: string;
  keywords?: string;
  canonical?: string;
  /**
   * Passed straight to Next's `robots` metadata field.
   *
   * For the legal pages: `{ index: false, follow: true }`. They are thin,
   * near-identical across every shop that uses the same template, and they
   * compete with the pages that should rank — but their links still need
   * following, which is why this is a meta tag and not a robots.txt rule.
   * A disallowed page is a page Google cannot read the noindex on.
   */
  robots?: { index: boolean; follow: boolean };
}

/**
 * Build Next.js metadata object from CMS page metadata with fallbacks.
 */
export function buildPageMetadata(
  slug: string,
  cmsData: PageMetadata | null,
  defaults: PageMetadataDefaults
) {
  const base = {
    metadataBase: DEFAULT_METADATA_BASE,
    alternates: {
      canonical: defaults.canonical ?? `/${slug}`,
    },
  };

  if (cmsData?.isActive !== false && (cmsData?.metaTitle || cmsData?.metaDescription)) {
    const title = cmsData.metaTitle ?? defaults.title;
    // Trimmed at a word: an admin pasting a paragraph into the CMS field
    // should not produce a snippet that stops mid-word.
    const description = metaDescription(cmsData.metaDescription ?? defaults.description ?? '');
    const canonical = cmsData.canonicalUrl ?? defaults.canonical ?? `/${slug}`;

    return {
      ...base,
      title,
      description,
      keywords: cmsData.metaKeywords ?? defaults.keywords ?? '',
      alternates: { canonical },
      ...(defaults.robots ? { robots: defaults.robots } : {}),
      // A CMS image wins; otherwise the brand card, so there is always one.
      ...shareTags(title, description, canonical, cmsData.ogImage || undefined),
    };
  }

  const canonical = defaults.canonical ?? `/${slug}`;
  const description = metaDescription(defaults.description ?? '');

  return {
    ...base,
    title: defaults.title,
    description,
    keywords: defaults.keywords ?? '',
    alternates: { canonical },
    ...(defaults.robots ? { robots: defaults.robots } : {}),
    ...shareTags(defaults.title, description, canonical),
  };
}
