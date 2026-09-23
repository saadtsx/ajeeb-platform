import Link from "next/link";
import { withLocationSelector } from "@/lib/location/active-delivery";

export function StoreBreadcrumb({
  locale,
  storeName,
  storeType,
  storeHref,
  categoryName,
  productName,
  selector,
}: {
  locale: string;
  storeName: string;
  storeType?: string | null;
  storeHref?: string;
  categoryName?: string | null;
  productName?: string | null;
  selector?: string | null;
}) {
  const ar = locale === "ar";
  const homeHref = withLocationSelector(`/${locale}`, selector);
  const storesHref = withLocationSelector(`/${locale}/stores`, selector);

  return (
    <nav
      aria-label={ar ? "مسار التنقل" : "Breadcrumb"}
      className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-ajeeb-muted sm:text-sm"
    >
      <Link href={homeHref} className="transition-colors hover:text-ajeeb">
        {ar ? "السوق" : "Marketplace"}
      </Link>
      <span aria-hidden="true" className="text-ajeeb-border">
        ›
      </span>
      <Link href={storesHref} className="transition-colors hover:text-ajeeb">
        {storeType ?? (ar ? "بقالة / مواد غذائية" : "Grocery / Baqala")}
      </Link>
      <span aria-hidden="true" className="text-ajeeb-border">
        ›
      </span>
      {storeHref ? (
        <Link href={storeHref} className="line-clamp-1 transition-colors hover:text-ajeeb">
          {storeName}
        </Link>
      ) : (
        <span className="line-clamp-1 font-bold text-ajeeb-text">{storeName}</span>
      )}
      {categoryName && (
        <>
          <span aria-hidden="true" className="text-ajeeb-border">
            ›
          </span>
          <span className={productName ? "line-clamp-1" : "line-clamp-1 font-bold text-ajeeb-text"}>
            {categoryName}
          </span>
        </>
      )}
      {productName && (
        <>
          <span aria-hidden="true" className="text-ajeeb-border">
            ›
          </span>
          <span className="line-clamp-1 font-bold text-ajeeb-text">{productName}</span>
        </>
      )}
    </nav>
  );
}
