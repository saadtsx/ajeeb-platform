import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionUser } from "@/lib/auth/get-session";

type CustomerOrderDetailRow = {
  updated_at: string;
  id: string;
  order_number: string;
  status: string;
  subtotal_sar: number;
  delivery_fee_sar: number;
  total_sar: number;
  payment_method: string;
  delivery_address_text: string;
  customer_note: string | null;
  created_at: string;
  merchant_id: string;
  driver_id: string | null;
  merchants: {
    business_name: string | null;
    business_name_ar: string | null;
  } | null;
};

export type CustomerOrderListRow = {
  updated_at: string;
  id: string;
  order_number: string;
  status: string;
  total_sar: number;
  payment_method: string;
  created_at: string;
  merchant_id: string;
  customer_action_required?: boolean;
  merchants: {
    business_name: string | null;
    business_name_ar: string | null;
  } | null;
};

export type CustomerOrdersQueryResult =
  | { ok: true; orders: CustomerOrderListRow[] }
  | { ok: false; orders: CustomerOrderListRow[] };

export async function getCustomerOrders(): Promise<CustomerOrdersQueryResult> {
  const session = await getSessionUser();
  if (!session) return { ok: true, orders: [] };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, total_sar, payment_method, created_at, updated_at, merchant_id, customer_action_required, merchants(business_name, business_name_ar)"
    )
    .eq("customer_id", session.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[orders] getCustomerOrders:", error.code, error.message);
    return { ok: false, orders: [] };
  }
  return { ok: true, orders: (data ?? []) as CustomerOrderListRow[] };
}

export type CustomerOrderDetailQueryResult =
  | {
      ok: true;
      order: CustomerOrderDetailRow & {
        drivers: { full_name: string; phone: string } | null;
      };
      items: Array<Record<string, unknown>>;
      history: Array<{
        status: string;
        note: string | null;
        created_at: string;
      }>;
    }
  | { ok: false; notFound: boolean };

export async function getCustomerOrder(
  orderId: string
): Promise<CustomerOrderDetailQueryResult> {
  const session = await getSessionUser();
  if (!session) return { ok: false, notFound: true };

  const supabase = await createClient();
  const { data: order, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, subtotal_sar, delivery_fee_sar, total_sar, payment_method, delivery_address_text, customer_note, created_at, updated_at, merchant_id, driver_id, customer_action_required, below_min_order, merchants(business_name, business_name_ar)"
    )
    .eq("id", orderId)
    .eq("customer_id", session.id)
    .single();

  if (error || !order) {
    if (error && error.code !== "PGRST116" && error.code !== "22P02") {
      console.error("[orders] getCustomerOrder:", error.code, error.message);
      return { ok: false, notFound: false };
    }
    return { ok: false, notFound: true };
  }

  const orderRow = order as CustomerOrderDetailRow;

  const { data: items } = await supabase
    .from("order_items")
    .select("product_name, unit_price_sar, quantity, line_total_sar")
    .eq("order_id", orderId);

  const { data: history } = await supabase
    .from("order_status_history")
    .select("status, note, created_at")
    .eq("order_id", orderId)
    .order("created_at", { ascending: true });

  let driver: { full_name: string; phone: string } | null = null;
  const driverId = orderRow.driver_id;
  if (driverId) {
    try {
      const admin = createAdminClient();
      const { data: driverRow } = await admin
        .from("drivers")
        .select("full_name, phone")
        .eq("id", driverId)
        .maybeSingle();
      if (driverRow) {
        driver = driverRow as { full_name: string; phone: string };
      }
    } catch {
      driver = null;
    }
  }

  return {
    ok: true,
    order: { ...orderRow, drivers: driver },
    items: (items ?? []) as Array<Record<string, unknown>>,
    history: (history ?? []) as Array<{
      status: string;
      note: string | null;
      created_at: string;
    }>,
  };
}

export async function getMerchantOrders(merchantId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, total_sar, delivery_address_text, created_at, customer_id, customer_action_required, users(full_name, phone)"
    )
    .eq("merchant_id", merchantId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) return [];
  return data ?? [];
}

export async function getMerchantOrder(orderId: string, merchantId: string) {
  const supabase = await createClient();
  const { data: order, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, subtotal_sar, delivery_fee_sar, total_sar, payment_method, delivery_address_text, customer_note, created_at, customer_id, customer_action_required, below_min_order, users(full_name, phone)"
    )
    .eq("id", orderId)
    .eq("merchant_id", merchantId)
    .single();

  if (error || !order) return null;

  const { data: items } = await supabase
    .from("order_items")
    .select("product_name, unit_price_sar, quantity, line_total_sar")
    .eq("order_id", orderId);

  return { order, items: items ?? [] };
}
