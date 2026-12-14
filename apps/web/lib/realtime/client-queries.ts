"use client";

import { createClient } from "@/lib/supabase/client";

export async function fetchMerchantOrderListRow(orderId: string) {
  const supabase = createClient();
  const { data } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, total_sar, delivery_address_text, created_at, customer_id, customer_action_required, users(full_name, phone)"
    )
    .eq("id", orderId)
    .single();
  return data;
}

export async function fetchCustomerOrderListRow(orderId: string) {
  const supabase = createClient();
  const { data } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, total_sar, payment_method, created_at, updated_at, merchant_id, customer_action_required, merchants(business_name, business_name_ar)"
    )
    .eq("id", orderId)
    .single();
  return data;
}

/** Authorized customer order list for one-shot reconcile (RLS-scoped). */
export async function fetchCustomerOrdersListForReconcile(): Promise<{
  rows: Array<Record<string, unknown>>;
  error: boolean;
}> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, total_sar, created_at, updated_at, merchant_id, customer_action_required, merchants(business_name, business_name_ar)"
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[orders] reconcile list:", error.code, error.message);
    return { rows: [], error: true };
  }
  return { rows: (data ?? []) as Array<Record<string, unknown>>, error: false };
}

/** Authorized detail snapshot for one-shot reconcile (RLS-scoped). */
export async function fetchCustomerOrderDetailForReconcile(orderId: string) {
  const supabase = createClient();
  const { data: order, error } = await supabase
    .from("orders")
    .select("id, status, updated_at, driver_id")
    .eq("id", orderId)
    .single();

  if (error || !order) return null;

  const orderRow = order as {
    status: string;
    updated_at: string | null;
    driver_id: string | null;
  };

  const { data: history } = await supabase
    .from("order_status_history")
    .select("status, note, created_at")
    .eq("order_id", orderId)
    .order("created_at", { ascending: true });

  return {
    status: orderRow.status,
    updatedAt: orderRow.updated_at,
    driverId: orderRow.driver_id,
    history: (history ?? []) as Array<{
      status: string;
      note: string | null;
      created_at: string;
    }>,
  };
}

export type CustomerOrderExpandDetail = {
  subtotalSar: number;
  deliveryFeeSar: number;
  totalSar: number;
  paymentMethod: string;
  deliveryAddress: string;
  items: Array<{
    productName: string;
    quantity: number;
    lineTotalSar: number;
  }>;
};

export async function fetchCustomerOrderExpandDetail(
  orderId: string
): Promise<CustomerOrderExpandDetail | null> {
  const supabase = createClient();
  const { data: order, error } = await supabase
    .from("orders")
    .select(
      "id, subtotal_sar, delivery_fee_sar, total_sar, payment_method, delivery_address_text"
    )
    .eq("id", orderId)
    .single();

  if (error || !order) return null;

  const { data: items } = await supabase
    .from("order_items")
    .select("product_name, quantity, line_total_sar")
    .eq("order_id", orderId);

  const row = order as {
    subtotal_sar: number;
    delivery_fee_sar: number;
    total_sar: number;
    payment_method: string;
    delivery_address_text: string;
  };

  return {
    subtotalSar: Number(row.subtotal_sar),
    deliveryFeeSar: Number(row.delivery_fee_sar),
    totalSar: Number(row.total_sar),
    paymentMethod: row.payment_method,
    deliveryAddress: row.delivery_address_text,
    items: ((items ?? []) as Array<{
      product_name: string;
      quantity: number;
      line_total_sar: number;
    }>).map((item) => ({
      productName: item.product_name,
      quantity: item.quantity,
      lineTotalSar: Number(item.line_total_sar),
    })),
  };
}

export async function fetchDriverDeliveryListRow(deliveryId: string) {
  const supabase = createClient();
  const { data } = await supabase
    .from("deliveries")
    .select(
      `
      id, status, assigned_at, picked_up_at, delivered_at,
      orders!inner (
        id, order_number, status, total_sar, delivery_address_text,
        merchants (business_name, business_name_ar)
      )
    `
    )
    .eq("id", deliveryId)
    .single();
  return data;
}

export async function fetchMerchantDeliveryForOrder(orderId: string) {
  const supabase = createClient();
  const { data } = await supabase
    .from("deliveries")
    .select(
      `
      id, status, delivered_at, proof_image_url,
      drivers (full_name, phone)
    `
    )
    .eq("order_id", orderId)
    .maybeSingle();
  return data;
}

export async function fetchAdminOrderRow(orderId: string) {
  const supabase = createClient();
  const { data } = await supabase
    .from("orders")
    .select(
      `
      id, order_number, status, total_sar, payment_method, created_at,
      users:customer_id(full_name),
      merchants(business_name),
      deliveries(status, drivers(full_name))
    `
    )
    .eq("id", orderId)
    .single();
  return data;
}
