import type { SessionUser } from "@/lib/auth/get-session";
import type { CustomerAddressRow } from "@/server/queries/addresses";
import { OrdersIcon, PhoneIcon, PinIcon } from "@/components/ajeeb/icons";
import { homeCard, homeSectionTitle, homeShell } from "@/lib/home-layout";
import {
  ProfileDeliveryLocationRow,
  ProfileIdentityLocation,
} from "./profile-delivery-context";
import { ProfileActionRow } from "./profile-action-row";
import { ProfileSignOutButton } from "./profile-sign-out-button";

export function ProfileAccountView({
  locale,
  user,
  addresses,
  addressesError,
  urlAddressId,
}: {
  locale: string;
  user: SessionUser;
  addresses: CustomerAddressRow[];
  addressesError: string | null;
  urlAddressId?: string | null;
}) {
  const ar = locale === "ar";
  const name = user.fullName?.trim() || (ar ? "عميل عجيب" : "Ajeeb customer");
  const initial = (user.fullName ?? user.email ?? "A").charAt(0).toUpperCase();
  const savedAddresses = addressesError ? [] : addresses;
  const addressValue = addressesError
    ? ar
      ? "تعذر تحميل العناوين"
      : "Could not load addresses"
    : addresses.length === 0
      ? ar
        ? "لا عناوين محفوظة"
        : "No saved addresses"
      : ar
        ? `${addresses.length} محفوظ`
        : `${addresses.length} saved`;

  return (
    <div className={`${homeShell} mx-auto flex w-full max-w-2xl flex-col`}>
      <h1 className={homeSectionTitle}>{ar ? "حسابي" : "Account"}</h1>

      <section
        className={`${homeCard} mt-4 p-4 sm:px-5 sm:py-5`}
        aria-label={ar ? "هوية الحساب" : "Account identity"}
      >
        <div className="flex items-center gap-3.5 sm:gap-4">
          <span
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-ajeeb-lavender text-xl font-extrabold text-ajeeb ring-1 ring-ajeeb/10"
            aria-hidden
          >
            {initial}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[17px] font-extrabold leading-6 tracking-tight text-ajeeb-text sm:text-lg">
              {name}
            </p>
            {user.email ? (
              <p className="mt-0.5 truncate text-sm leading-5 text-ajeeb-muted">
                {user.email}
              </p>
            ) : null}
            {user.phone ? (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium leading-4 text-ajeeb-muted sm:text-sm">
                <PhoneIcon className="h-3.5 w-3.5 shrink-0 text-ajeeb" />
                <span className="min-w-0 truncate">{user.phone}</span>
              </p>
            ) : null}
            {!addressesError ? (
              <ProfileIdentityLocation
                addresses={savedAddresses}
                urlAddressId={urlAddressId}
              />
            ) : null}
          </div>
        </div>
      </section>

      {addressesError ? (
        <section className={`${homeCard} mt-3 px-4 py-3.5 sm:px-5`} role="alert">
          <p className="text-sm font-extrabold text-ajeeb-text">
            {ar ? "تعذر تحميل العناوين" : "Could not load addresses"}
          </p>
          <p className="mt-0.5 text-xs font-medium text-ajeeb-muted">
            {ar
              ? "حاول مرة أخرى من العناوين أو موقع التوصيل."
              : "Try again from Addresses or Delivery location."}
          </p>
        </section>
      ) : null}

      <nav
        className={`${homeCard} mt-5 overflow-hidden divide-y divide-ajeeb-border/50`}
        aria-label={ar ? "إعدادات الحساب" : "Account actions"}
      >
        <ProfileActionRow
          href={`/${locale}/addresses`}
          icon={PinIcon}
          title={ar ? "العناوين" : "Addresses"}
          value={addressValue}
        />
        <ProfileActionRow
          href={`/${locale}/orders`}
          icon={OrdersIcon}
          title={ar ? "الطلبات" : "Orders"}
        />
        <ProfileDeliveryLocationRow
          locale={locale}
          addresses={savedAddresses}
          addressesError={addressesError}
          urlAddressId={urlAddressId}
        />
      </nav>

      <div className={`${homeCard} mt-3 overflow-hidden`}>
        <ProfileSignOutButton locale={locale} />
      </div>
    </div>
  );
}
