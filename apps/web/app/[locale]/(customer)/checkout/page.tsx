import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { CheckoutForm } from "@/components/customer/checkout-form";
import { CheckoutWrongRole } from "@/components/customer/checkout-wrong-role";
import { CustomerEmptyPanel } from "@/components/customer/customer-empty-panel";
import { HomeIcon, PinIcon } from "@/components/ajeeb/icons";
import { getSessionUser } from "@/lib/auth/get-session";
import { LOCATION_SELECTOR_COOKIE } from "@/lib/location/constants";
import { resolveCheckoutAddressId } from "@/lib/location/active-delivery";
import { getCustomerAddresses } from "@/server/queries/addresses";
import { homeCard, homeSectionTitle } from "@/lib/home-layout";

export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ addressId?: string }>;
}) {
  const { locale } = await params;
  const { addressId } = await searchParams;
  const ar = locale === "ar";

  const checkoutPath = `/${locale}/checkout${addressId ? `?addressId=${addressId}` : ""}`;
  const user = await getSessionUser();

  if (!user) {
    redirect(
      `/${locale}/auth/login?returnTo=${encodeURIComponent(checkoutPath)}`
    );
  }

  if (user.role !== "customer") {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <h1 className={`${homeSectionTitle} mb-1`}>
          {ar ? "إتمام الطلب" : "Checkout"}
        </h1>
        <CheckoutWrongRole
          locale={locale}
          role={user.role}
          returnTo={checkoutPath}
        />
      </div>
    );
  }

  const [cookieStore, addresses] = await Promise.all([
    cookies(),
    getCustomerAddresses(),
  ]);
  const cookieSelector =
    cookieStore.get(LOCATION_SELECTOR_COOKIE)?.value ?? null;
  const checkout = resolveCheckoutAddressId({
    urlSelector: addressId,
    cookieSelector,
    addresses,
  });
  const address =
    checkout.addressId
      ? addresses.find((row) => row.id === checkout.addressId) ?? null
      : null;

  const selectHref = `/${locale}/select-location?returnTo=${encodeURIComponent(checkoutPath)}`;

  return (
    <div className="mx-auto w-full max-w-3xl">
      <h1 className={`${homeSectionTitle} mb-1`}>
        {ar ? "إتمام الطلب" : "Checkout"}
      </h1>

      {checkout.reason === "one_off" ? (
        <div className="mt-5">
          <CustomerEmptyPanel
            icon={<PinIcon className="h-7 w-7" />}
            title={
              ar
                ? "احفظ هذا الموقع كعنوان للتوصيل"
                : "Save this location as a delivery address"
            }
            description={
              ar
                ? "الموقع الحالي دبوس لمرة واحدة. لا يمكن إتمام الطلب عليه. احفظه كعنوان في حسابك حتى نتحقق من نطاق التوصيل."
                : "This is a one-off pin. It cannot be used to place an order. Save it as an account address so we can validate delivery range."
            }
            action={
              <Link
                href={selectHref}
                className="inline-flex min-h-11 items-center rounded-2xl bg-ajeeb px-6 py-3 text-sm font-bold text-white [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-deep"
              >
                {ar ? "حفظ العنوان" : "Save address"}
              </Link>
            }
          />
        </div>
      ) : checkout.reason === "not_owned" ? (
        <div className="mt-5">
          <CustomerEmptyPanel
            icon={<PinIcon className="h-7 w-7" />}
            title={
              ar ? "عنوان التوصيل غير متاح" : "That delivery address isn’t available"
            }
            description={
              ar
                ? "العنوان المحدد غير موجود في حسابك. اختر عنواناً محفوظاً أو أضف عنواناً جديداً."
                : "The selected address is not on your account. Choose a saved address or add a new one."
            }
            action={
              <Link
                href={selectHref}
                className="inline-flex min-h-11 items-center rounded-2xl bg-ajeeb px-6 py-3 text-sm font-bold text-white [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-deep"
              >
                {ar ? "اختيار عنوان" : "Choose address"}
              </Link>
            }
          />
        </div>
      ) : !address ? (
        <div className="mt-5">
          <CustomerEmptyPanel
            icon={<PinIcon className="h-7 w-7" />}
            title={
              ar ? "أضف عنوان توصيل لحسابك" : "Add a delivery address to your account"
            }
            description={
              ar
                ? "نحتاج عنواناً محفوظاً للتحقق من نطاق التوصيل وإيصال طلبك."
                : "We need a saved address to validate delivery range and deliver your order."
            }
            action={
              <Link
                href={selectHref}
                className="inline-flex min-h-11 items-center rounded-2xl bg-ajeeb px-6 py-3 text-sm font-bold text-white [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-deep"
              >
                {ar ? "إضافة عنوان" : "Add address"}
              </Link>
            }
          />
        </div>
      ) : (
        <CheckoutForm
          locale={locale}
          addressId={address.id}
          addressSection={
            <div>
              <p className="mb-2 text-xs font-extrabold uppercase tracking-wide text-ajeeb-muted">
                {ar ? "١ · عنوان التوصيل" : "1 · Delivery address"}
              </p>
              <div className={`flex items-center gap-3 p-3.5 ${homeCard}`}>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ajeeb-lavender">
                  <HomeIcon className="h-5 w-5 text-ajeeb" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold text-ajeeb-text">{address.label}</p>
                  <p className="truncate text-xs font-medium text-ajeeb-muted">
                    {address.address_line}
                  </p>
                </div>
                <Link
                  href={`/${locale}/select-location?returnTo=${encodeURIComponent(checkoutPath)}`}
                  className="min-h-11 shrink-0 px-1 text-sm font-bold text-ajeeb [@media(hover:hover)_and_(pointer:fine)]:hover:underline"
                >
                  {ar ? "تغيير" : "Change"}
                </Link>
              </div>
            </div>
          }
        />
      )}
    </div>
  );
}
