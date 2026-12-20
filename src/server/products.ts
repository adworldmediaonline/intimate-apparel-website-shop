import { cache } from "react";
import { API_ENDPOINT } from "./api-endpoint";
import { enrichProductsWithDisplayPrices } from "@/server/enrich-products";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

export interface PaginatedProductsResponse {
  data: unknown[];
  pagination: {
    currentPage: number;
    totalPages: number;
    totalProducts: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

/** Server-side fetch for initial shop products (SSR). No caching. */
export async function getPaginatedProductsServer(
  params: {
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    subcategory?: string;
    color?: string;
    /** Any curated list key: the two built-in rows, or a collection. */
    homeRow?: string;
    sortBy?: string;
    sortOrder?: string;
    /**
     * Ask for the light document shape: `hasOptions` and `variantImage` instead
     * of the full `productConfigurations`, which is ~94% of the payload. Only
     * for grids - anything rendering the variant picker needs the full shape.
     */
    slim?: boolean;
  } = {},
  { retries = 0 }: { retries?: number } = {}
): Promise<PaginatedProductsResponse | null> {
  if (!API_BASE_URL?.trim()) return null;

  try {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || value === "" || value === false) return;
      searchParams.append(key, value === true ? "1" : String(value));
    });
    // Grid adapters use only the count, and still accept older API responses.
    if (params.slim) searchParams.set("reviewCountOnly", "1");
    const url = `${API_BASE_URL}/api/product/paginated?${searchParams.toString()}`;
    const request = () => fetch(url, {
      // Retry only the default shop's prerender. A signal skips React's
      // per-render memoization so a retry can get a fresh response.
      signal: retries ? AbortSignal.timeout(8000) : undefined,
      next: {
        revalidate: 86400,
        tags: params.homeRow ? ["products", "home-rows"] : ["products"],
      },
    });
    let response = await request().catch(error => {
      if (!retries) throw error;
      return null;
    });
    for (let attempt = 0; attempt < retries && (!response || response.status >= 500); attempt++) {
      await response?.body?.cancel();
      await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
      response = await request().catch(() => null);
    }
    if (!response) return null;
    if (!response.ok) {
      if (response.status !== 400) console.error('Paginated products API status:', response.status);
      return null;
    }
    const json = await response.json();
    if (!json?.success || !Array.isArray(json?.data)) return null;
    return {
      data: json.data,
      pagination: json.pagination ?? {
        currentPage: 1,
        totalPages: 1,
        totalProducts: json.data.length,
        hasNextPage: false,
        hasPrevPage: false,
      },
    };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return null; // Expected when request is aborted (navigation, etc.)
    }
    console.error("Error fetching paginated products:", error);
    return null;
  }
}

export interface ProductColour {
  name: string;
  slug: string;
  count: number;
}

/**
 * Distinct colours across the catalogue, for the shop's colour facet.
 *
 * Colours are stored as option names under each product's "Colour"
 * configuration, so the backend aggregates them; there is no colour field to
 * read. Returns [] on any failure — the shop must render without the facet.
 */
export async function getProductColours(): Promise<ProductColour[]> {
  if (!API_BASE_URL?.trim()) return [];

  try {
    const response = await fetch(`${API_BASE_URL}${API_ENDPOINT.PRODUCT_COLOURS}`, {
      next: { revalidate: 86400, tags: ["products"] },
    });
    if (!response.ok) return [];
    const json = await response.json();
    return Array.isArray(json?.data) ? (json.data as ProductColour[]) : [];
  } catch {
    return [];
  }
}

export interface CategoryCount {
  name: string;
  slug: string;
  count: number;
}

/**
 * How many products each category lists, counted by the backend with the same
 * matcher the product list uses.
 *
 * The sidebar used to count the hand-kept `products` array on the Category
 * document, which nobody updates — "Baby Doll (2)" over a page of five.
 * Returns [] on any failure: a category with no number beside it is better
 * than a category with the wrong one.
 */
export async function getCategoryCounts(): Promise<CategoryCount[]> {
  if (!API_BASE_URL?.trim()) return [];

  try {
    const response = await fetch(`${API_BASE_URL}${API_ENDPOINT.CATEGORY_COUNTS}`, {
      next: { revalidate: 3600, tags: ["products"] },
    });
    if (!response.ok) return [];
    const json = await response.json();
    return Array.isArray(json?.data) ? (json.data as CategoryCount[]) : [];
  } catch {
    return [];
  }
}

export async function getProductsShow() {
  try {
    const response = await fetch(`${API_BASE_URL}${API_ENDPOINT.PRODUCTS_SHOW}`, {
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error("Failed to fetch products");
    }
    const data = await response.json();
    if (!data?.result) {
      throw new Error("No products found");
    }
    return data.result;
  } catch (error) {
    console.error("Error fetching products:", error);
    return [];
  }
}

/**
 * Minimal product fetch for breadcrumb - no enrichment, no coupon fetch.
 * Returns raw product with category and title only.
 */
async function getProductSingleMinimalInternal(id: string) {
  try {
    const response = await fetch(
      `${API_BASE_URL}${API_ENDPOINT.PRODUCTS_SINGLE}/${id}`,
      { cache: "no-store" }
    );
    if (!response.ok) {
      throw new Error("Failed to fetch product");
    }
    const data = await response.json();
    return data ?? null;
  } catch (error) {
    console.error("Error fetching product (minimal):", error);
    return null;
  }
}

export const getProductSingleMinimal = cache(getProductSingleMinimalInternal);

/**
 * Full product fetch with price enrichment. Deduplicated by React cache() within request.
 */
async function getProductSingleInternal(id: string) {
  try {
    const response = await fetch(
      `${API_BASE_URL}${API_ENDPOINT.PRODUCTS_SINGLE}/${id}`,
      { cache: "no-store" }
    );
    if (!response.ok) {
      throw new Error("Failed to fetch product");
    }
    const data = await response.json();
    if (!data) return null;

    const [enriched] = await enrichProductsWithDisplayPrices([data]);
    return enriched ?? data;
  } catch (error) {
    console.error("Error fetching product:", error);
    return null;
  }
}

export const getProductSingle = cache(getProductSingleInternal);

/**
 * Cached, price-enriched product fetch used for the product page's METADATA, JSON-LD
 * schema, and server-rendered body.
 *
 * Uses `'use cache'` (cacheComponents) so the page's metadata (og:image/title), the
 * Product JSON-LD, and the body content are PRERENDERED into the static HTML shell that
 * Vercel serves — visible to view-source / Schema.org validator / non-JS crawlers —
 * instead of being deferred into a streamed Suspense block.
 *
 * Enrichment (`enrichProductsWithDisplayPrices`) is pure price math (no fetch/cookies/
 * time), so it is safe to run inside the cache and gives the body correct display prices.
 *
 * Tagged `product-schema` so the admin panel can revalidate on product edits via the
 * existing /api/revalidate route (price/stock edits → revalidate to refresh the shell).
 */
export async function getProductForSchema(id: string) {
  "use cache";
  const { cacheTag, cacheLife } = await import("next/cache");
  cacheTag("product-schema", `product-schema:${id}`);
  try {
    const response = await fetch(
      `${API_BASE_URL}${API_ENDPOINT.PRODUCTS_SINGLE}/${id}`
    );
    if (!response.ok) {
      // IMPORTANT: never persist a "not found" for hours. A newly created or
      // just-published product whose page is first rendered while the lookup
      // still misses (draft window, propagation lag, transient API blip) would
      // otherwise bake "Product not found" into the ISR/prerendered page for the
      // full `hours` TTL — with nothing to bust it (search uses no-store, so it
      // keeps showing the product, exactly the reported mismatch). Cache the
      // negative result only briefly so the page self-heals on the next request.
      cacheLife("seconds");
      return null;
    }
    const data = await response.json();
    if (!data) {
      cacheLife("seconds");
      return null;
    }
    // Positive result: cache for hours as before. Admin edits/publishes bust the
    // `product-schema:${id}` tag on-demand (see admin revalidation wiring).
    cacheLife("days");
    const [enriched] = await enrichProductsWithDisplayPrices([data]);
    return enriched ?? data;
  } catch (error) {
    cacheLife("seconds");
    console.error("Error fetching product (cached):", error);
    return null;
  }
}

export async function getRelatedProducts(id: string) {
  try {
    const response = await fetch(
      `${API_BASE_URL}${API_ENDPOINT.PRODUCTS_RELATED}/${id}`,
      {
        // Was `no-store`, so every product page view pulled this from the
        // origin. Related products only change when the catalogue does, and
        // the `products` tag is already busted on admin edits.
        next: { revalidate: 86400, tags: ["products"] },
      }
    );
    if (!response.ok) {
      throw new Error("Failed to fetch related products");
    }
    const data = await response.json();

    const relatedProducts =
      data?.data?.filter((p: { _id: string }) => p._id !== id).slice(0, 8) || [];

    return relatedProducts;
  } catch (error) {
    console.error("Error fetching related products:", error);
    return [];
  }
}
