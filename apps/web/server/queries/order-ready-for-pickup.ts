import { createAdminClient } from "@/lib/supabase/admin";
import type { ReadyForPickupBlockReason } from "@/lib/orders/collaboration";

async function countUnresolvedMerchantPickItems(orderId: string): Promise<number> {
  const admin = createAdminClient();
  const { data: items } = await admin
    .from("order_items")
    .select("id, quantity, picked_qty, merchant_suggested")
    .eq("order_id", orderId);
  const { data: changes } = await admin
    .from("order_change_requests")
    .select("proposed_items, status")
    .eq("order_id", orderId)
    .in("status", ["draft", "pending"]);

  const stagedItemIds = new Set(
    ((changes ?? []) as Array<{ proposed_items?: Record<string, unknown> }>)
      .map((row) => String(row.proposed_items?.original_item_id ?? ""))
      .filter(Boolean)
  );

  let unresolved = 0;
  for (const row of (items ?? []) as Array<{
    id: string;
    quantity: number;
    picked_qty?: number;
    merchant_suggested?: boolean;
  }>) {
    if (row.merchant_suggested) continue;
    if (stagedItemIds.has(row.id)) continue;
    const picked = Math.min(
      Math.max(Number(row.picked_qty ?? 0), 0),
      row.quantity
    );
    if (row.quantity - picked <= 0) continue;
    unresolved += 1;
  }
  return unresolved;
}

async function orderHadStoreQtyRevisionsDb(orderId: string): Promise<boolean> {
  const admin = createAdminClient();
  const { data: changes } = await admin
    .from("order_change_requests")
    .select("id")
    .eq("order_id", orderId)
    .limit(1);
  if ((changes ?? []).length > 0) return true;

  const { data: messages } = await admin
    .from("order_messages")
    .select("id")
    .eq("order_id", orderId)
    .eq("kind", "substitution_proposed")
    .limit(1);
  return (messages ?? []).length > 0;
}

async function customerConfirmedOrderAfterUpdatesDb(
  orderId: string
): Promise<boolean> {
  const admin = createAdminClient();
  const { data: messages } = await admin
    .from("order_messages")
    .select("body, payload, sender_role")
    .eq("order_id", orderId)
    .eq("sender_role", "customer");
  return ((messages ?? []) as Array<{
    body?: string;
    payload?: Record<string, unknown>;
  }>).some(
    (message) =>
      message.payload?.orderConfirmedAfterUpdates === true ||
      String(message.body ?? "").includes(
        "confirmed the order after store updates"
      ) ||
      String(message.body ?? "").includes("أكّد العميل الطلب بعد")
  );
}

export async function orderBlocksReadyForPickup(
  orderId: string
): Promise<{ blocked: boolean; reason?: ReadyForPickupBlockReason }> {
  const admin = createAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("below_min_order")
    .eq("id", orderId)
    .maybeSingle();
  if ((order as { below_min_order?: boolean } | null)?.below_min_order) {
    return { blocked: true, reason: "below_min" };
  }

  if ((await countUnresolvedMerchantPickItems(orderId)) > 0) {
    return { blocked: true, reason: "finish_picking" };
  }

  const { data: drafts } = await admin
    .from("order_change_requests")
    .select("id")
    .eq("order_id", orderId)
    .eq("status", "draft")
    .limit(1);
  if ((drafts ?? []).length > 0) {
    return { blocked: true, reason: "notify_customer" };
  }

  const { data: pending } = await admin
    .from("order_change_requests")
    .select("id")
    .eq("order_id", orderId)
    .eq("status", "pending")
    .limit(1);
  if ((pending ?? []).length > 0) {
    return { blocked: true, reason: "awaiting_reply" };
  }

  const { data: items } = await admin
    .from("order_items")
    .select("id, quantity, picked_qty, merchant_suggested")
    .eq("order_id", orderId);
  const { data: staged } = await admin
    .from("order_change_requests")
    .select("proposed_items")
    .eq("order_id", orderId)
    .in("status", ["draft", "pending"]);
  const stagedIds = new Set(
    ((staged ?? []) as Array<{ proposed_items?: Record<string, unknown> }>)
      .map((row) => String(row.proposed_items?.original_item_id ?? ""))
      .filter(Boolean)
  );
  for (const row of (items ?? []) as Array<{
    id: string;
    quantity: number;
    picked_qty?: number;
    merchant_suggested?: boolean;
  }>) {
    if (row.merchant_suggested) continue;
    if (stagedIds.has(row.id)) continue;
    const picked = Math.min(
      Math.max(Number(row.picked_qty ?? 0), 0),
      row.quantity
    );
    if (picked > 0 && picked < row.quantity) {
      return { blocked: true, reason: "orphan" };
    }
  }

  if (await orderHadStoreQtyRevisionsDb(orderId)) {
    if (!(await customerConfirmedOrderAfterUpdatesDb(orderId))) {
      return { blocked: true, reason: "awaiting_customer_confirm" };
    }
  }

  return { blocked: false };
}
