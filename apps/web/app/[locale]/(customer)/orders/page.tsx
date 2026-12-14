import { requireRole } from "@/lib/auth/require-role";
import type { Locale } from "@/lib/i18n/config";
import { CustomerOrdersListLive } from "@/components/realtime/customer-orders-list-live";
import type { CustomerOrderListItem } from "@/components/customer/customer-orders-tabs";
import { getCustomerOrders } from "@/server/queries/orders";
import { customerStoreDisplayName } from "@/lib/orders/display";
import { homeSectionTitle } from "@/lib/home-layout";

export default async function OrdersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ placed?: string; ids?: string }>;
}) {
  const { locale } = await params;
  const { ids } = await searchParams;
  const highlightOrderIds = (ids ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter((value) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        value
      )
    );
  const ar = locale === "ar";
  const user = await requireRole(["customer"], locale as Locale, {
    returnTo: `/${locale}/orders`,
  });
  const result = await getCustomerOrders();

  const items: CustomerOrderListItem[] = result.orders.map((order) => ({
    id: order.id,
    orderNumber: order.order_number,
    status: order.status,
    totalSar: Number(order.total_sar),
    createdAt: order.created_at,
    updatedAt: order.updated_at,
    storeName: customerStoreDisplayName(order.merchants, locale),
    merchantId: order.merchant_id ?? null,
    customerActionRequired: Boolean(order.customer_action_required),
  }));

  return (
    <div className="mx-auto w-full max-w-3xl">
      <h1 className={`${homeSectionTitle} mb-1`}>
        {ar ? "طلباتي" : "My orders"}
      </h1>
      <p className="mb-4 text-sm font-medium text-ajeeb-muted">
        {ar
          ? "تتبع طلباتك الحالية والسابقة من بقالة حيّك."
          : "Track current and past orders from your neighborhood super market."}
      </p>
      <CustomerOrdersListLive
        locale={locale}
        customerId={user.id}
        initialOrders={items}
        initialLoadError={!result.ok}
        highlightOrderIds={highlightOrderIds}
      />
    </div>
  );
}
