import { getSessionUser } from "@/lib/auth/get-session";
import { getCustomerAddresses } from "@/server/queries/addresses";
import { getCookieConsentDecision } from "@/server/queries/cookie-consent";
import { CartProvider } from "@/lib/cart/cart-provider";
import { AjeebNavbar } from "@/components/ajeeb/navbar";
import { CartBar } from "@/components/customer/cart-bar";
import { CartToast } from "@/components/customer/cart-toast";
import { CartDrawer } from "@/components/customer/cart-drawer";
import { CookieConsentBanner } from "@/components/customer/cookie-consent-banner";
import { DeliveryLocationProvider } from "@/components/customer/delivery-location-provider";
import { CustomerFooter } from "@/components/customer/customer-footer";
import { CustomerMain } from "@/components/customer/customer-main";
import { BottomNav } from "@/components/shared/bottom-nav";

export default async function CustomerLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  // Run concurrently: get_my_addresses is a SECURITY DEFINER RPC filtered by
  // auth.uid() at the RLS/SQL level, so it's safe to call unconditionally
  // (guests just get zero rows) — no need to wait on the session lookup
  // first. Awaiting these sequentially was one extra full network round
  // trip on every single navigation in the customer app.
  const [session, addresses, cookieConsent] = await Promise.all([
    getSessionUser(),
    getCustomerAddresses(),
    getCookieConsentDecision(),
  ]);

  return (
    <CartProvider>
      <DeliveryLocationProvider
        locale={locale}
        hasAccountAddresses={addresses.length > 0}
      >
        <div className="flex min-h-dvh w-full flex-col overflow-x-hidden bg-white">
          <AjeebNavbar locale={locale} session={session} addresses={addresses} />
          <CustomerMain>{children}</CustomerMain>
          <CustomerFooter locale={locale} />
          <CartBar locale={locale} />
          <BottomNav locale={locale} />
          <CartToast />
          <CartDrawer locale={locale} />
          <CookieConsentBanner locale={locale} initialConsent={cookieConsent} />
        </div>
      </DeliveryLocationProvider>
    </CartProvider>
  );
}
