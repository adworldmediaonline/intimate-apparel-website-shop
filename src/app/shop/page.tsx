import { resolveShopSort } from '@/lib/shop-sort';
import { getShopMetadata, ShopBody } from './shop-body';

export const generateMetadata = getShopMetadata;

/**
 * The shop, filtered and paginated by the query string.
 *
 * This page used to hardcode page 1 and no filters, with a rewrite sending
 * /shop?page=2 to a second route that did read them. That works for a URL
 * typed or opened fresh — a rewrite is applied to a document request — but
 * not for a link. Clicking "2" is a client-side navigation within the same
 * route, and a page that never reads searchParams gives the router no reason
 * to render anything new: the URL changed and the grid did not.
 *
 * So the page reads them itself. The expensive half stays in ShopBody, which
 * is cached per combination of these values, so the plain /shop is still
 * served from one render and every filter still reuses its own.
 */
type ShopPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

const firstParam = (value: string | string[] | undefined): string =>
  (Array.isArray(value) ? value[0] : value)?.trim() ?? '';

/** Equivalent inputs must resolve to one cache key: "red,blue" is "blue,red". */
const normalizeColourFilter = (value: string): string =>
  [...new Set(value.split(',').map(colour => colour.trim().toLowerCase()).filter(Boolean))]
    .sort()
    .join(',');

export default async function ShopPage({ searchParams }: ShopPageProps) {
  const params = await searchParams;
  const page = Math.floor(Number(firstParam(params?.page)));
  const collection = firstParam(params?.collection).toLowerCase();

  return (
    <ShopBody
      page={Number.isSafeInteger(page) && page > 0 ? page : 1}
      sortKey={resolveShopSort(firstParam(params?.sort)).key}
      category={firstParam(params?.category)}
      subcategory={firstParam(params?.subcategory)}
      color={normalizeColourFilter(firstParam(params?.color))}
      search={firstParam(params?.search)}
      collection={/^[a-z0-9-]{1,60}$/.test(collection) ? collection : ''}
    />
  );
}
