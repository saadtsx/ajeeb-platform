import { requireRole } from "@/lib/auth/require-role";
import type { Locale } from "@/lib/i18n/config";
import { AddressList } from "@/components/customer/address-list";
import { AddressForm } from "@/components/customer/address-form";
import { getCustomerAddressesResult } from "@/server/queries/addresses";
import { homeCard, homeSectionSub, homeSectionTitle, homeShell } from "@/lib/home-layout";

export default async function AddressesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const ar = locale === "ar";
  await requireRole(["customer"], locale as Locale, {
    returnTo: `/${locale}/addresses`,
  });
  const { ok, addresses } = await getCustomerAddressesResult();

  return (
    <div className={`${homeShell} mx-auto flex w-full max-w-2xl flex-col gap-5`}>
      <header>
        <h1 className={homeSectionTitle}>{ar ? "عناويني" : "My addresses"}</h1>
        <p className={homeSectionSub}>
          {ar
            ? "العناوين المحفوظة تظهر عند التسوق وإتمام الطلب."
            : "Saved addresses are used when you shop and check out."}
        </p>
      </header>

      {ok ? (
        <section>
          <AddressList locale={locale} addresses={addresses} selectable />
        </section>
      ) : (
        <section
          className={`${homeCard} px-5 py-6`}
          role="alert"
        >
          <p className="text-sm font-extrabold text-ajeeb-text">
            {ar ? "تعذر تحميل العناوين" : "Could not load addresses"}
          </p>
          <p className="mt-1 text-xs font-medium text-ajeeb-muted">
            {ar
              ? "حاول مرة أخرى. يمكنك إضافة عنوان جديد أدناه."
              : "Try again. You can still add a new address below."}
          </p>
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
        <AddressForm locale={locale} />
      </section>
    </div>
  );
}
