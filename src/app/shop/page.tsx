import { resolveShopSort } from '@/lib/shop-sort';
import { getShopMetadata, ShopBody } from './shop-body';

export const generateMetadata = getShopMetadata;

// Filtered URLs must read searchParams for both the grid and SEO metadata.
// The default catalogue is prerendered separately (see next.config.js).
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
