import Link from "next/link";
import { StoreBreadcrumb } from "@/components/ajeeb/store-detail/store-breadcrumb";
import { CustomerEmptyPanel } from "@/components/customer/customer-empty-panel";
import { ProductDetailActions } from "@/components/customer/product-detail-actions";
import { ProductReviewsPanel } from "@/components/customer/product-reviews-panel";
import { getSessionUser } from "@/lib/auth/get-session";
import { homeCard } from "@/lib/home-layout";
import { productTitleWithoutPack } from "@/lib/products/size-options";
import { withLocationSelector } from "@/lib/location/active-delivery";
import { getMerchantById } from "@/server/queries/merchants";
import { resolveActiveDeliveryFromRequest } from "@/server/queries/browse-location";
import { getProductReviews } from "@/server/queries/product-reviews";
import {
  getMerchantProductById,
  getMerchantProductSizeOptions,
} from "@/server/queries/products";

export default async function ProductDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; merchantId: string; productId: string }>;
  searchParams: Promise<{ addressId?: string }>;
}) {
  const { locale, merchantId, productId } = await params;
  const { addressId } = await searchParams;
  const ar = locale === "ar";

  const [merchant, product, session, delivery] = await Promise.all([
    getMerchantById(merchantId),
    getMerchantProductById(merchantId, productId, locale),
    getSessionUser(),
    resolveActiveDeliveryFromRequest(addressId),
  ]);
  const selector = delivery.selector;

  if (!merchant || !product) {
    return (
      <div className="mx-auto max-w-xl">
        <CustomerEmptyPanel
          title={ar ? "المنتج غير موجود" : "Product not found"}
          action={
            <Link
              href={withLocationSelector(`/${locale}/stores/${merchantId}`, selector)}
              className="inline-flex rounded-2xl bg-ajeeb px-5 py-2.5 text-sm font-bold text-white hover:bg-ajeeb-deep"
            >
              {ar ? "العودة للمتجر" : "Back to store"}
            </Link>
          }
        />
      </div>
    );
  }

  const storeName =
    ar && merchant.business_name_ar
      ? merchant.business_name_ar
      : merchant.business_name;
  const [reviews, sizeOptions] = await Promise.all([
    getProductReviews(product.product_master_id, merchantId),
    getMerchantProductSizeOptions(merchantId, product, locale),
  ]);
  const description =
    (ar ? product.description_ar : product.description_en) || product.description;

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6 px-0 py-2 md:gap-8 md:px-2 md:py-4">
      <StoreBreadcrumb
        locale={locale}
        storeName={storeName}
        storeHref={withLocationSelector(`/${locale}/stores/${merchantId}`, selector)}
        categoryName={product.category_name}
        productName={productTitleWithoutPack(product)}
        selector={selector}
      />

      <ProductDetailActions
        locale={locale}
        product={product}
        sizeOptions={sizeOptions}
        storeName={storeName}
        description={description}
        merchant={{
          merchantId,
          merchantName: storeName,
          deliveryFeeSar: Number(merchant.delivery_fee_sar),
          minOrderSar: Number(merchant.min_order_sar),
          freeDeliveryThresholdSar: Number(merchant.free_delivery_threshold_sar ?? 0),
        }}
      />

      <div className={`${homeCard} p-5 sm:p-6`}>
        <ProductReviewsPanel
          locale={locale}
          merchantId={merchantId}
          productId={productId}
          productMasterId={product.product_master_id}
          signedIn={session?.role === "customer"}
          reviews={reviews}
        />
      </div>
    </div>
  );
}
