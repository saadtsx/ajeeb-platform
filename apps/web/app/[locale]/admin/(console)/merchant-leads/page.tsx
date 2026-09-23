import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/page-skeleton";

export default async function AdminMerchantLeadsPage() {
  const t = await getTranslations("admin");
  return (
    <div>
      <PageHeader title={t("merchantLeads")} />
      <PageSkeleton title={t("merchantLeads")} />
    </div>
  );
}
