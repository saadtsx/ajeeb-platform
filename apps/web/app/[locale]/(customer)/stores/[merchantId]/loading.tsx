import { getLocale } from "next-intl/server";
import { StoreDetailRouteSkeleton } from "@/components/customer/customer-loading-fallbacks";

export default async function StoreDetailLoading() {
  const locale = await getLocale();
  return <StoreDetailRouteSkeleton locale={locale} />;
}
