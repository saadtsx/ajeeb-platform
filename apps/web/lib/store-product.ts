import { withLocationSelector } from "@/lib/location/active-delivery";

export function storeProductHref(
  locale: string,
  merchantId: string,
  productId: string,
  selector?: string | null
) {
  return withLocationSelector(
    `/${locale}/stores/${merchantId}/products/${productId}`,
    selector
  );
}
