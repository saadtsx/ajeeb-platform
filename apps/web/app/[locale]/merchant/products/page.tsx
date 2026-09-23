import { Suspense } from "react";
import { MerchantProductsPanel } from "@/components/merchant/merchant-products-panel";
import { AddProductForm } from "@/components/merchant/add-product-form";
import { DashboardListSkeleton } from "@/components/shared/dashboard-list-skeleton";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { getSessionUser } from "@/lib/auth/get-session";
import { getMerchantForOwner } from "@/server/queries/merchants";
import { getMerchantOwnerProducts } from "@/server/queries/merchant-dashboard";

export default async function MerchantProductsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const ar = locale === "ar";

  return (
    <div className="space-y-4">
      <PageHeader
        title={ar ? "المنتجات" : "Products"}
        description={
          ar
            ? "حدّث السعر والمخزون أو أضف حجماً آخر"
            : "Update price and stock, or add another pack size"
        }
      />
      <AddProductForm locale={locale} />
      <Suspense fallback={<DashboardListSkeleton />}>
        <MerchantProductsBody locale={locale} />
      </Suspense>
    </div>
  );
}

async function MerchantProductsBody({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const session = await getSessionUser();
  if (!session) return null;

  const merchant = await getMerchantForOwner(session.id);
  if (!merchant) {
    return (
      <Card>
        <CardContent className="p-6 text-sm">
          {ar ? "لا يوجد متجر مرتبط بحسابك" : "No store linked to your account"}
        </CardContent>
      </Card>
    );
  }

  const products = await getMerchantOwnerProducts(merchant.id, locale);
  const categories = [
    ...new Set(
      products.map((p) => p.category_name).filter((c): c is string => Boolean(c))
    ),
  ].sort();

  return (
    <MerchantProductsPanel
      locale={locale}
      products={products}
      categories={categories}
    />
  );
}
