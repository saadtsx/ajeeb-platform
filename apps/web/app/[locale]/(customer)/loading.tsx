import { getLocale } from "next-intl/server";
import { CustomerShellSkeleton } from "@/components/customer/customer-loading-fallbacks";

export default async function CustomerLoading() {
  const locale = await getLocale();
  return <CustomerShellSkeleton locale={locale} />;
}
