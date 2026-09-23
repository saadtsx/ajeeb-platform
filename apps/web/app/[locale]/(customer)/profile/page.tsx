import { requireRole } from "@/lib/auth/require-role";
import type { Locale } from "@/lib/i18n/config";
import { ProfileAccountView } from "@/components/customer/profile-account-view";
import { getCustomerAddressesResult } from "@/server/queries/addresses";

export default async function ProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ addressId?: string }>;
}) {
  const { locale } = await params;
  const { addressId } = await searchParams;
  const user = await requireRole(["customer"], locale as Locale, {
    returnTo: `/${locale}/profile`,
  });
  const addressResult = await getCustomerAddressesResult();
  const urlAddressId =
    addressId && addressId !== "current" ? addressId : null;

  return (
    <ProfileAccountView
      locale={locale}
      user={user}
      addresses={addressResult.addresses}
      addressesError={addressResult.error}
      urlAddressId={urlAddressId}
    />
  );
}
