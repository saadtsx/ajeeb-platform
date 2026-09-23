import Link from "next/link";
import { redirect } from "next/navigation";
import { MerchantStoreForm } from "@/components/merchant/merchant-store-form";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { getSessionUser } from "@/lib/auth/get-session";
import { createClient } from "@/lib/supabase/server";
import { getActiveShopTypes } from "@/server/queries/shop-types";
import { getActiveCategories } from "@/server/queries/categories";
import { getMerchantForOwner } from "@/server/queries/merchants";

export default async function BecomeMerchantPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const ar = locale === "ar";
  const session = await getSessionUser();

  if (!session) {
    redirect(`/${locale}/auth/register/merchant`);
  }

  if (session.role === "merchant") {
    const owned = await getMerchantForOwner(session.id);
    if (owned) {
      redirect(`/${locale}/merchant/onboarding`);
    }
  }

  if (session.role !== "customer" && session.role !== "merchant") {
    return (
      <Card>
        <CardContent className="p-6 text-sm">
          {ar
            ? "هذا المسار متاح لحسابات العملاء الذين يريدون فتح متجر."
            : "This path is for customer accounts opening a store."}
          <Link
            href={`/${locale}`}
            className="mt-4 block font-bold text-ajeeb hover:underline"
          >
            {ar ? "العودة للرئيسية" : "Back to home"}
          </Link>
        </CardContent>
      </Card>
    );
  }

  const [shopTypes, categories] = await Promise.all([
    getActiveShopTypes(),
    getActiveCategories(),
  ]);

  let commercialRegistrationNumber = "";
  let defaultBusinessName = "";
  let defaultPhoneLocal = "";
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const phoneRaw =
    session.phone ??
    (typeof user?.user_metadata?.phone === "string"
      ? user.user_metadata.phone
      : user?.phone ?? "");

  if (phoneRaw) {
    const digits = phoneRaw.replace(/\D/g, "");
    if (digits.startsWith("966") && digits.length >= 12) {
      defaultPhoneLocal = digits.slice(3);
    } else if (digits.startsWith("05") && digits.length >= 10) {
      defaultPhoneLocal = digits.slice(1);
    } else if (/^5\d{8}$/.test(digits)) {
      defaultPhoneLocal = digits;
    }
  }

  const crFromMeta = user?.user_metadata?.commercial_registration_number;
  if (typeof crFromMeta === "string") {
    commercialRegistrationNumber = crFromMeta;
  }
  const shopFromMeta = user?.user_metadata?.shop_name;
  if (typeof shopFromMeta === "string") {
    defaultBusinessName = shopFromMeta;
  }

  const registrationPrefilled =
    Boolean(defaultPhoneLocal) && Boolean(commercialRegistrationNumber);

  const shopTypeIdsFromMeta = user?.user_metadata?.shop_type_ids;
  const defaultShopTypeIds = Array.isArray(shopTypeIdsFromMeta)
    ? shopTypeIdsFromMeta.filter((id): id is string => typeof id === "string")
    : [];

  return (
    <div className="mx-auto max-w-2xl space-y-6 pb-8">
      <PageHeader
        title={ar ? "افتح متجرك على عجيب" : "Open your store on Ajeeb"}
        description={
          ar
            ? "أنشئ ملف متجرك. ستتم مراجعته من الإدارة قبل بدء استقبال الطلبات."
            : "Create your store profile. Admin will review it before you can receive orders."
        }
      />
      <MerchantStoreForm
        locale={locale}
        shopTypes={shopTypes}
        categories={categories}
        commercialRegistrationNumber={commercialRegistrationNumber}
        defaultBusinessName={defaultBusinessName}
        defaultPhoneLocal={defaultPhoneLocal}
        defaultShopTypeIds={defaultShopTypeIds}
        lockRegistrationFields={registrationPrefilled}
      />
    </div>
  );
}
