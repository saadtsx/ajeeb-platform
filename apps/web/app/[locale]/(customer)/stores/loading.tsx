import { getLocale } from "next-intl/server";
import { StoresRouteSkeleton } from "@/components/customer/customer-loading-fallbacks";

export default async function StoresLoading() {
  const locale = await getLocale();
  return <StoresRouteSkeleton locale={locale} />;
}
