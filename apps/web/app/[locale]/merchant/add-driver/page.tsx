import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/auth/get-session";
import { PageHeader } from "@/components/shared/page-header";
import { AddDriverForm } from "@/components/merchant/add-driver-form";
import { getMerchantForOwner } from "@/server/queries/merchants";

export default async function MerchantAddDriverPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const isAr = locale === "ar";
  const session = await getSessionUser();
  if (!session) return null;

  const merchant = await getMerchantForOwner(session.id);
  if (!merchant) notFound();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader
        title={isAr ? "إضافة سائق" : "Add driver"}
        description={
          isAr
            ? "سجّل سائقاً جديداً وارفع رخصة القيادة وإقامة السائق. سيتم ربطه بمتجرك مباشرة."
            : "Register a new driver and upload their license and Driver Aqama. They will be linked to your store immediately."
        }
      />
      <AddDriverForm locale={locale} />
    </div>
  );
}
