import Link from "next/link";
import { formatMinimumOrder, formatSar } from "@/lib/utils";
import type { NearbyMerchant } from "@/server/queries/merchants";

export function StoreList({
  locale,
  stores,
  addressId,
}: {
  locale: string;
  stores: NearbyMerchant[];
  addressId?: string;
}) {
  const addressQuery = addressId ? `?addressId=${addressId}` : "";

  if (!stores.length) {
    return (
      <section className="nearby-vendors">
        <div className="nearby-vendors-head">
          <h3>{locale === "ar" ? "المتاجر القريبة" : "Nearby stores"}</h3>
        </div>
        <p className="nearby-vendor-meta">
          {locale === "ar"
            ? "عذراً، لا يوجد متجر شريك يخدم هذا الموقع حالياً."
            : "Sorry, no Ajeeb partner store currently serves this location."}
        </p>
      </section>
    );
  }

  return (
    <section className="nearby-vendors">
      <div className="nearby-vendors-head">
        <h3>{locale === "ar" ? "المتاجر القريبة" : "Vendors near your location"}</h3>
        <span className="nearby-vendors-status">
          {stores.length} {locale === "ar" ? "متجر" : "stores"}
        </span>
      </div>
      <div className="nearby-vendors-list">
        {stores.map((store) => {
          const name =
            locale === "ar" && store.business_name_ar
              ? store.business_name_ar
              : store.business_name;

          return (
            <Link
              key={store.id}
              href={`/${locale}/stores/${store.id}${addressQuery}`}
              prefetch
              className="nearby-vendor-card"
            >
              <h4>{name}</h4>
              <p className="nearby-vendor-meta">
                {store.distance_km.toFixed(1)} km · {store.avg_delivery_minutes}{" "}
                {locale === "ar" ? "دقيقة" : "min"} ·{" "}
                {formatSar(
                  Number(store.delivery_fee_sar),
                  locale === "ar" ? "ar-SA" : "en-SA"
                )}{" "}
                {locale === "ar" ? "توصيل" : "delivery"} ·{" "}
                {formatMinimumOrder(
                  Number(store.min_order_sar),
                  locale === "ar" ? "ar-SA" : "en-SA"
                )}
                {store.is_open
                  ? locale === "ar"
                    ? " · مفتوح"
                    : " · Open"
                  : locale === "ar"
                    ? " · مغلق"
                    : " · Closed"}
              </p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
