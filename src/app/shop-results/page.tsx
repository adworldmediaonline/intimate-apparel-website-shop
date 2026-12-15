import { resolveShopSort } from '@/lib/shop-sort';
import { getShopMetadata, ShopBody } from '../shop/shop-body';

export const generateMetadata = getShopMetadata;

type ShopPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

function normalizeColourFilter(value: string): string {
  const colours = value.split(',').map(colour => colour.trim().toLowerCase()).filter(Boolean);
  return [...new Set(colours)].sort().join(',');
}

export default async function FilteredShopPage({ searchParams }: ShopPageProps) {
  const params = await searchParams;
  const page = Math.floor(Number(firstParam(params?.page)));
  const collection = firstParam(params?.collection).toLowerCase();

  // The arguments form the cache key. Resolve equivalent inputs before
  // calling ShopBody so they reuse the same render.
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
