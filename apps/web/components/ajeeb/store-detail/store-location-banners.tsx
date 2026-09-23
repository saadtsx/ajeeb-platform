import Link from "next/link";
import { withLocationSelector } from "@/lib/location/active-delivery";

export function StoreLocationBanners({
  locale,
  merchantId,
  isPreviewMode,
  orderingDisabled,
  selector,
}: {
  locale: string;
  merchantId: string;
  /** Browsing with Riyadh preview — no real guest/account location. */
  isPreviewMode?: boolean;
  orderingDisabled?: boolean;
  selector?: string | null;
}) {
  const ar = locale === "ar";
  const returnTo = encodeURIComponent(
    withLocationSelector(`/${locale}/stores/${merchantId}`, selector)
  );

  return (
    <>
      {isPreviewMode && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ajeeb-border/70 bg-ajeeb-lavender/60 px-4 py-3 md:px-5">
          <p className="text-xs font-semibold text-ajeeb-text sm:text-sm">
            {ar
              ? "معاينة المنتجات. حدد موقع التوصيل للتأكد من التوفر."
              : "Previewing products. Set your delivery location to confirm availability."}
          </p>
          <Link
            href={`/${locale}/select-location?returnTo=${returnTo}`}
            className="shrink-0 rounded-full bg-ajeeb px-4 py-2 text-xs font-bold text-white hover:bg-ajeeb-deep"
          >
            {ar ? "حدد الموقع" : "Set location"}
          </Link>
        </div>
      )}

      {orderingDisabled && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 md:px-5">
          <p className="text-xs font-bold text-red-700 sm:text-sm">
            {ar
              ? "هذا المتجر لا يوصل إلى موقعك المحدد."
              : "This store does not deliver to your selected location."}
          </p>
          <Link
            href={`/${locale}/select-location?returnTo=${returnTo}`}
            className="shrink-0 rounded-full bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
          >
            {ar ? "تغيير الموقع" : "Change location"}
          </Link>
        </div>
      )}
    </>
  );
}
