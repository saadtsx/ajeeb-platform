import Link from "next/link";
import { getSessionUser } from "@/lib/auth/get-session";
import { getCustomerAddresses } from "@/server/queries/addresses";
import { AddressForm } from "@/components/customer/address-form";
import { AddressList } from "@/components/customer/address-list";
import { GuestLocationForm } from "@/components/customer/guest-location-form";
import { PinIcon } from "@/components/ajeeb/icons";
import { homeCard, homeSectionSub, homeSectionTitle, homeShell } from "@/lib/home-layout";

export default async function SelectLocationPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const { locale } = await params;
  const { returnTo } = await searchParams;
  const ar = locale === "ar";

  const session = await getSessionUser();
  const addresses = session ? await getCustomerAddresses() : [];
  const current = addresses.find((a) => a.is_default) ?? addresses[0];
  const safeReturnTo =
    returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//")
      ? returnTo
      : undefined;

  return (
    <div className={`${homeShell} mx-auto flex w-full max-w-2xl flex-col gap-5`}>
      <header>
        <h1 className={homeSectionTitle}>
          {ar ? "حدد موقع التوصيل" : "Set your delivery location"}
        </h1>
        <p className={homeSectionSub}>
          {ar
            ? "الخريطة، ثم الدبوس، ثم تفاصيل العنوان، ثم الحفظ — نعرض المتاجر التي توصل إلى موقعك."
            : "Map, pin, address details, then save. We only show stores that deliver to you."}
        </p>
      </header>

      {current ? (
        <section className={`${homeCard} flex items-start gap-3 p-4`}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ajeeb-lavender text-ajeeb">
            <PinIcon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-ajeeb-muted">
              {ar ? "الموقع الحالي" : "Current location"}
            </p>
            <p className="truncate text-sm font-extrabold text-ajeeb-text">
              {current.label}
            </p>
            <p className="mt-0.5 text-sm font-medium leading-snug text-ajeeb-text">
              {current.address_line}
            </p>
          </div>
        </section>
      ) : null}

      {session ? (
        <>
          {addresses.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-extrabold text-ajeeb-text">
                {ar ? "عناوينك المحفوظة" : "Your saved addresses"}
              </h2>
              <AddressList
                locale={locale}
                addresses={addresses}
                selectable
                returnTo={safeReturnTo}
              />
            </section>
          )}
          <section className={`${homeCard} p-4 sm:p-5`}>
            <h2 className="text-sm font-extrabold text-ajeeb-text">
              {ar ? "إضافة عنوان جديد" : "Add a new address"}
            </h2>
            <p className="mt-1 text-xs font-medium text-ajeeb-muted">
              {ar
                ? "حدد الدبوس على الخريطة، أدخل التفاصيل، ثم احفظ."
                : "Set the pin on the map, fill in the details, then save."}
            </p>
            <AddressForm locale={locale} redirectOnSuccess returnTo={safeReturnTo} />
          </section>
        </>
      ) : (
        <>
          <section className={`${homeCard} p-4 sm:p-5`}>
            <h2 className="text-sm font-extrabold text-ajeeb-text">
              {ar ? "موقع التوصيل" : "Delivery location"}
            </h2>
            <p className="mt-1 text-xs font-medium text-ajeeb-muted">
              {ar
                ? "حدد الدبوس على الخريطة ثم احفظ موقع التوصيل."
                : "Set the pin on the map, then save your delivery location."}
            </p>
            <GuestLocationForm locale={locale} returnTo={safeReturnTo} />
          </section>
          <p className="rounded-3xl bg-ajeeb-lavender px-4 py-3 text-xs font-semibold text-ajeeb-text">
            {ar ? "لديك حساب؟ " : "Have an account? "}
            <Link
              href={`/${locale}/auth/login?returnTo=${encodeURIComponent(`/${locale}/select-location`)}`}
              className="font-extrabold text-ajeeb [@media(hover:hover)_and_(pointer:fine)]:hover:underline"
            >
              {ar ? "سجّل الدخول" : "Sign in"}
            </Link>{" "}
            {ar
              ? "لحفظ عناوينك واستخدامها عند إتمام الطلب."
              : "to save addresses and use them at checkout."}
          </p>
        </>
      )}
    </div>
  );
}
