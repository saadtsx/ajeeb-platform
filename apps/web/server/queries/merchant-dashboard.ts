import { createClient } from "@/lib/supabase/server";
import { getMerchantById } from "./merchants";
import { getMerchantOrders } from "./orders";

const NEW_STATUSES = new Set(["placed", "pending"]);
const COMPLETED_STATUSES = new Set(["delivered", "completed"]);
const CANCELLED_STATUSES = new Set(["cancelled", "rejected", "delivery_failed"]);
const ACTIVE_STATUSES = new Set([
  "accepted",
  "preparing",
  "ready_for_pickup",
  "driver_assigned",
  "picked_up",
  "on_the_way",
  "out_for_delivery",
]);
const DELIVERY_ASSIGNED_STATUSES = new Set([
  "driver_assigned",
  "picked_up",
  "on_the_way",
  "out_for_delivery",
]);

type OpenResult = { data: boolean | null };
type ProductAvailabilityRow = {
  id: string;
  is_available: boolean;
  stock_qty: number | null;
};
type ProductsResult = { data: ProductAvailabilityRow[] | null };

function isToday(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

export type MerchantDashboardData = {
  merchant: Awaited<ReturnType<typeof getMerchantById>>;
  isOpen: boolean;
  metrics: {
    newOrders: number;
    activeOrders: number;
    completedOrders: number;
    todayOrders: number;
    readyForPickup: number;
    assignedDeliveries: number;
    activeProducts: number;
    estimatedOrderValue: number;
  };
  statusSummary: Record<string, number>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: string;
    totalSar: number;
    createdAt: string;
    customerName: string;
  }>;
};

async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  fallback: T
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function getMerchantDashboard(
  merchantId: string
): Promise<MerchantDashboardData | null> {
  const supabase = await createClient();
  const merchant = await withTimeout(getMerchantById(merchantId), 8000, null);
  if (!merchant) return null;

  const emptyOrders: Awaited<ReturnType<typeof getMerchantOrders>> = [];
  const fallback: [
    OpenResult,
    Awaited<ReturnType<typeof getMerchantOrders>>,
    ProductsResult,
  ] = [{ data: true }, emptyOrders, { data: [] }];
  const [{ data: openData }, orders, { data: products }] = await withTimeout(
    Promise.all([
      supabase.rpc("is_merchant_open", {
        p_merchant_id: merchantId,
      } as never) as unknown as Promise<OpenResult>,
      getMerchantOrders(merchantId),
      supabase
        .from("merchant_products")
        .select("id, is_available, stock_qty")
        .eq("merchant_id", merchantId) as unknown as Promise<ProductsResult>,
    ]),
    8000,
    fallback
  );

  const isOpen = Boolean(openData);
  const statusSummary: Record<string, number> = {};
  let newOrders = 0;
  let activeOrders = 0;
  let completedOrders = 0;
  let todayOrders = 0;
  let readyForPickup = 0;
  let assignedDeliveries = 0;
  let estimatedOrderValue = 0;

  for (const row of orders) {
    const o = row as Record<string, unknown>;
    const status = o.status as string;
    const total = Number(o.total_sar);
    const createdAt = o.created_at as string;

    statusSummary[status] = (statusSummary[status] ?? 0) + 1;

    if (NEW_STATUSES.has(status)) newOrders += 1;
    if (COMPLETED_STATUSES.has(status)) completedOrders += 1;
    if (
      !COMPLETED_STATUSES.has(status) &&
      !CANCELLED_STATUSES.has(status)
    ) {
      activeOrders += 1;
      estimatedOrderValue += total;
    }
    if (isToday(createdAt)) todayOrders += 1;
    if (status === "ready_for_pickup") readyForPickup += 1;
    if (DELIVERY_ASSIGNED_STATUSES.has(status)) assignedDeliveries += 1;
  }

  const activeProducts = (products ?? []).filter(
    (p) =>
      (p as { is_available: boolean }).is_available &&
      ((p as { stock_qty: number }).stock_qty ?? 0) > 0
  ).length;

  const recentOrders = orders.slice(0, 5).map((row) => {
    const o = row as Record<string, unknown>;
    const customer = o.users as { full_name?: string } | null;
    return {
      id: o.id as string,
      orderNumber: o.order_number as string,
      status: o.status as string,
      totalSar: Number(o.total_sar),
      createdAt: o.created_at as string,
      customerName: customer?.full_name ?? "Customer",
    };
  });

  return {
    merchant,
    isOpen,
    metrics: {
      newOrders,
      activeOrders,
      completedOrders,
      todayOrders,
      readyForPickup,
      assignedDeliveries,
      activeProducts,
      estimatedOrderValue,
    },
    statusSummary,
    recentOrders,
  };
}

export type MerchantOwnerProduct = {
  id: string;
  product_master_id: string | null;
  name_ar: string;
  name_en: string;
  display_name: string;
  category_name: string | null;
  unit: string;
  price_sar: number;
  is_available: boolean;
  stock_qty: number;
  image_url: string | null;
  updated_at: string;
};

export async function getMerchantOwnerProducts(
  merchantId: string,
  locale: string
): Promise<MerchantOwnerProduct[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("merchant_products")
    .select(
      `
      id, product_master_id, name_ar, name_en, price_sar, is_available, stock_qty, image_url, unit, updated_at,
      product_master (
        name_ar, name_en, image_url, category_id,
        categories (name_ar, name_en)
      )
    `
    )
    .eq("merchant_id", merchantId)
    .order("updated_at", { ascending: false });

  if (error || !data) return [];

  const ar = locale === "ar";
  return (data as Array<Record<string, unknown>>).map((row) => {
    const pm = row.product_master as {
      name_ar?: string;
      name_en?: string;
      image_url?: string | null;
      categories?: { name_ar: string; name_en: string } | null;
    } | null;
    const category = pm?.categories;
    const name_en = (row.name_en as string)?.trim() || pm?.name_en?.trim() || "";
    const name_ar = (row.name_ar as string)?.trim() || pm?.name_ar?.trim() || "";
    return {
      id: row.id as string,
      product_master_id: (row.product_master_id as string | null) ?? null,
      name_ar,
      name_en,
      display_name: ar ? name_ar || name_en : name_en || name_ar,
      category_name: category
        ? ar
          ? category.name_ar
          : category.name_en
        : null,
      unit: (row.unit as string)?.trim() || "item",
      price_sar: Number(row.price_sar),
      is_available: row.is_available !== false,
      stock_qty: (row.stock_qty as number) ?? 0,
      image_url: (row.image_url as string | null) ?? pm?.image_url ?? null,
      updated_at: row.updated_at as string,
    };
  });
}

export type MerchantSubscription = {
  plan: string;
  status: string;
  price_sar: number;
  starts_at: string;
  ends_at: string | null;
};

export async function getMerchantSubscription(
  merchantId: string
): Promise<MerchantSubscription | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("subscriptions")
    .select("plan, status, price_sar, starts_at, ends_at")
    .eq("merchant_id", merchantId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return (data as MerchantSubscription | null) ?? null;
}
