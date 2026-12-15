import { DEFAULT_SHOP_SORT } from '@/lib/shop-sort';
import { getShopMetadata, ShopBody } from './shop-body';

export const generateMetadata = getShopMetadata;

export default function ShopPage() {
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
