import { Suspense } from "react";
import { getSessionUser } from "@/lib/auth/get-session";
import { PageHeader } from "@/components/shared/page-header";
import { DashboardListSkeleton } from "@/components/shared/dashboard-list-skeleton";
import { MerchantOrdersListLive } from "@/components/realtime/merchant-orders-list-live";
import { Card, CardContent } from "@/components/ui/card";
import { getMerchantForOwner } from "@/server/queries/merchants";
import { getMerchantOrders } from "@/server/queries/orders";
import type { MerchantOrderListItem } from "@/lib/realtime/types";
import { EmptyState } from "@/components/shared/empty-state";

export default async function MerchantOrdersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  return (
    <div className="space-y-4">
      <PageHeader title={locale === "ar" ? "الطلبات" : "Orders"} />
      <Suspense fallback={<DashboardListSkeleton />}>
        <MerchantOrdersBody locale={locale} />
      </Suspense>
    </div>
  );
}

async function MerchantOrdersBody({ locale }: { locale: string }) {
  const session = await getSessionUser();
  if (!session) return null;

  const merchant = await getMerchantForOwner(session.id);
  if (!merchant) {
    return (
      <Card>
        <CardContent className="p-6 text-sm">
          {locale === "ar" ? "لا يوجد متجر مرتبط بحسابك" : "No store linked to your account"}
        </CardContent>
      </Card>
    );
  }

  const m = merchant as { id: string; business_name: string };
  const orders = await getMerchantOrders(m.id);
  const initialOrders: MerchantOrderListItem[] = orders.map((order) => {
    const o = order as Record<string, unknown>;
    const customer = o.users as { full_name?: string; phone?: string } | null;
    return {
      id: o.id as string,
      orderNumber: o.order_number as string,
      status: o.status as string,
      totalSar: Number(o.total_sar),
      deliveryAddress: o.delivery_address_text as string,
      customerName: customer?.full_name ?? "Customer",
      customerPhone: customer?.phone ?? "",
      customerActionRequired: Boolean(o.customer_action_required),
    };
  });

  if (!orders.length) {
    return (
      <EmptyState
        title={locale === "ar" ? "لا توجد طلبات بعد" : "No orders yet"}
        description={
          locale === "ar"
            ? "ستظهر طلبات العملاء هنا عند الطلب من متجرك."
            : "Customer orders will appear here when they order from your store."
        }
      />
    );
  }

  return (
    <MerchantOrdersListLive locale={locale} initialOrders={initialOrders} />
  );
}
