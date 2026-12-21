import { DEFAULT_SHOP_SORT } from '@/lib/shop-sort';
import { getShopMetadata, ShopBody } from '../shop/shop-body';

// Never forward request props here. Both metadata and cards must prerender.
export function generateMetadata() {
  return getShopMetadata({});
}

export default function DefaultShopPage() {
  return (
    <ShopBody
      page={1}
      sortKey={DEFAULT_SHOP_SORT.key}
      category=""
      subcategory=""
      color=""
      search=""
      collection=""
    />
  );
}
