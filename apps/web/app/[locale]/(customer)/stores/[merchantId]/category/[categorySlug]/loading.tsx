import { getLocale } from "next-intl/server";
import { StoreDetailRouteSkeleton } from "@/components/customer/customer-loading-fallbacks";

export default async function StoreCategoryLoading() {
  const locale = await getLocale();
  return <StoreDetailRouteSkeleton locale={locale} />;
}
