"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionUser } from "@/lib/auth/get-session";
import { errorMessage } from "@/lib/errors/messages";
import type { OrderStatus } from "@/lib/orders/statuses";
import {
  canCustomerCancelOrder,
  canMerchantCancelOrder,
  canMerchantTransition,
  isOrderStatus,
} from "@/lib/orders/statuses";
import { resolveMerchantCancelReasonNote } from "@/lib/orders/merchant-cancel-reasons";
import { orderBlocksReadyForPickup } from "@/server/queries/order-ready-for-pickup";
import { readyForPickupBlockMessage } from "@/lib/orders/collaboration";
import {
  checkoutRequestFingerprint,
  merchantGroupIdempotencyKey,
} from "@/lib/cart/checkout-fingerprint";

type CheckoutItem = {
  productId: string;
  quantity: number;
};

const MERCHANT_ALLOWED_STATUSES: OrderStatus[] = [
  "accepted",
  "rejected",
  "preparing",
  "ready_for_pickup",
];

const MERCHANT_STATUS_NOTIFICATION: Record<
  string,
  { titleEn: string; titleAr: string; bodyEn: string; bodyAr: string }
> = {
  accepted: {
    titleEn: "Order accepted",
    titleAr: "تم قبول الطلب",
    bodyEn: "The store accepted your order and will start preparing it.",
    bodyAr: "قبل المتجر طلبك وسيبدأ بتحضيره.",
  },
  rejected: {
    titleEn: "Order rejected",
    titleAr: "تم رفض الطلب",
    bodyEn: "The store could not accept your order.",
    bodyAr: "تعذر على المتجر قبول طلبك.",
  },
  preparing: {
    titleEn: "Preparing your order",
    titleAr: "جاري تحضير طلبك",
    bodyEn:
      "The store is checking each item against stock. You'll be asked to accept, reject, or add alternatives if anything is unavailable.",
    bodyAr:
      "المتجر يتحقق من كل منتج في المخزون. سُطلب منك القبول أو الرفض أو إضافة بدائل إذا كان أي منتج غير متوفر.",
  },
  ready_for_pickup: {
    titleEn: "Ready for pickup",
    titleAr: "جاهز للاستلام",
    bodyEn: "Your order is ready for the driver to pick up.",
    bodyAr: "طلبك جاهز لاستلام السائق.",
  },
};

type PlaceOrderRow = {
  order_id?: string;
  orderId?: string;
  order_number?: string;
  is_new?: boolean;
};

const PLACE_ORDER_CODES = [
  "idempotency_conflict",
  "not_authenticated",
  "not_authorized",
  "cart_empty",
  "no_address",
  "invalid_address",
  "outside_radius",
  "merchant_unavailable",
  "merchant_closed",
  "product_unavailable",
  "insufficient_stock",
  "minimum_order",
] as const;

function extractOrderId(data: unknown): string | null {
  const row = (Array.isArray(data) ? data[0] : data) as PlaceOrderRow | string | null;
  if (!row) return null;
  if (typeof row === "string" && row.length > 0) return row;
  if (typeof row !== "object") return null;
  const id = row.order_id ?? row.orderId;
  return typeof id === "string" && id.length > 0 ? id : null;
}

export type PlaceOrderCode = (typeof PLACE_ORDER_CODES)[number];

function extractPlaceOrderCode(raw: string): PlaceOrderCode | null {
  const lower = (raw ?? "").toLowerCase();
  return PLACE_ORDER_CODES.find((c) => lower.includes(c)) ?? null;
}

function mapPlaceOrderError(raw: string, locale: string): string {
  const message = (raw ?? "").trim();
  if (!message) return errorMessage("orderFailed", locale);

  const code =
    extractPlaceOrderCode(message) ??
    message.split(":")[0]?.trim() ??
    message;

  switch (code) {
    case "not_authenticated":
      return errorMessage("notAuthenticated", locale);
    case "not_authorized":
      return errorMessage("notAuthorized", locale);
    case "cart_empty":
      return errorMessage("cartEmpty", locale);
    case "no_address":
      return errorMessage("noAddress", locale);
    case "invalid_address":
      return errorMessage("invalidAddress", locale);
    case "outside_radius":
      return errorMessage("outsideRadius", locale);
    case "merchant_unavailable":
      return errorMessage("merchantUnavailable", locale);
    case "merchant_closed":
      return errorMessage("merchantClosed", locale);
    case "product_unavailable":
      return errorMessage("productUnavailable", locale);
    case "insufficient_stock": {
      const name = message.includes(":")
        ? message.slice(message.toLowerCase().indexOf("insufficient_stock") + "insufficient_stock".length)
            .replace(/^[:\s]+/, "")
            .trim()
        : "";
      return name
        ? `${errorMessage("productUnavailable", locale)}: ${name}`
        : errorMessage("productUnavailable", locale);
    }
    case "idempotency_conflict":
      return errorMessage("idempotencyConflict", locale);
    case "minimum_order": {
      const min = message.includes(":")
        ? message.slice(message.toLowerCase().indexOf("minimum_order") + "minimum_order".length)
            .replace(/^[:\s]+/, "")
            .trim()
        : "";
      const formatted = Number(min);
      const amount = Number.isFinite(formatted) ? formatted.toFixed(2) : min;
      return `${errorMessage("minimumOrder", locale)}${amount ? ` (SAR ${amount})` : ""}`;
    }
    default:
      return message || errorMessage("orderFailed", locale);
  }
}

function extractConflictOrderId(raw: string): string | undefined {
  const match = raw.match(
    /idempotency_conflict[:\s]+([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i
  );
  return match?.[1];
}

type CheckoutReplayInput = {
  merchantId: string;
  addressId: string;
  items: CheckoutItem[];
};

async function replayExistingOrder(
  supabase: Awaited<ReturnType<typeof createClient>>,
  customerId: string,
  idempotencyKey: string,
  input: CheckoutReplayInput
): Promise<{ kind: "match" | "conflict"; orderId: string } | null> {
  const { data } = await supabase
    .from("orders")
    .select("id, merchant_id, delivery_address_id, checkout_fingerprint")
    .eq("customer_id", customerId)
    .eq("idempotency_key", idempotencyKey)
    .maybeSingle();
  const order = data as {
    id?: string;
    merchant_id?: string;
    delivery_address_id?: string | null;
    checkout_fingerprint?: string | null;
  } | null;
  if (!order?.id) return null;

  const incoming = checkoutRequestFingerprint({
    merchantId: input.merchantId,
    addressId: input.addressId,
    items: input.items,
  });

  let stored =
    typeof order.checkout_fingerprint === "string" &&
    order.checkout_fingerprint.length > 0
      ? order.checkout_fingerprint
      : null;

  if (!stored) {
    const { data: lines } = await supabase
      .from("order_items")
      .select("merchant_product_id, quantity")
      .eq("order_id", order.id);
    stored = checkoutRequestFingerprint({
      merchantId: order.merchant_id ?? "",
      addressId: order.delivery_address_id ?? "",
      items: (
        (lines ?? []) as Array<{
          merchant_product_id: string;
          quantity: number;
        }>
      ).map((line) => ({
        productId: line.merchant_product_id,
        quantity: line.quantity,
      })),
    });
  }

  return {
    kind: stored === incoming ? "match" : "conflict",
    orderId: order.id,
  };
}

function conflictActionResult(
  locale: string,
  orderId: string | undefined,
  raw?: string
): { error: string; code: PlaceOrderCode; orderId?: string } {
  return {
    error: raw
      ? mapPlaceOrderError(raw, locale)
      : errorMessage("idempotencyConflict", locale),
    code: "idempotency_conflict",
    orderId,
  };
}

export async function createOrderAction(
  locale: string,
  input: {
    merchantId: string;
    addressId: string;
    items: CheckoutItem[];
    customerNote?: string;
    idempotencyKey?: string;
  }
): Promise<{ error?: string; code?: PlaceOrderCode; orderId?: string }> {
  try {
    const session = await getSessionUser();
    if (!session) {
      return {
        error: errorMessage("notAuthenticated", locale),
        code: "not_authenticated",
      };
    }

    if (session.role !== "customer") {
      return {
        error: errorMessage("notAuthorized", locale),
        code: "not_authorized",
      };
    }

    if (!input.items.length) {
      return { error: errorMessage("cartEmpty", locale), code: "cart_empty" };
    }

    if (!input.addressId) {
      return { error: errorMessage("noAddress", locale), code: "no_address" };
    }

    const idempotencyKey = input.idempotencyKey?.trim() || null;
    const supabase = await createClient();
    const replayInput: CheckoutReplayInput = {
      merchantId: input.merchantId,
      addressId: input.addressId,
      items: input.items,
    };

    // Hung-response recovery: same key + same payload returns the existing
    // order. Same key + different payload is a conflict, never a fake success.
    if (idempotencyKey) {
      const replay = await replayExistingOrder(
        supabase,
        session.id,
        idempotencyKey,
        replayInput
      );
      if (replay?.kind === "match") return { orderId: replay.orderId };
      if (replay?.kind === "conflict") {
        return conflictActionResult(locale, replay.orderId);
      }
    }

    const { data, error } = await supabase.rpc("place_customer_order", {
      p_merchant_id: input.merchantId,
      p_address_id: input.addressId,
      p_items: input.items.map((item) => ({
        product_id: item.productId,
        quantity: item.quantity,
      })),
      p_customer_note: input.customerNote?.trim() || null,
      p_idempotency_key: idempotencyKey,
    } as never);

    if (error) {
      const raw = [error.message, error.details, error.hint]
        .filter((part): part is string => typeof part === "string" && part.trim().length > 0)
        .join(" — ");

      const code = extractPlaceOrderCode(raw);
      if (code === "idempotency_conflict") {
        return conflictActionResult(locale, extractConflictOrderId(raw), raw);
      }

      // Duplicate-key race: order may already exist. Re-check semantics.
      if (idempotencyKey && /duplicate key|unique constraint/i.test(raw)) {
        const replay = await replayExistingOrder(
          supabase,
          session.id,
          idempotencyKey,
          replayInput
        );
        if (replay?.kind === "match") return { orderId: replay.orderId };
        if (replay?.kind === "conflict") {
          return conflictActionResult(locale, replay.orderId);
        }
      }

      const mapped = mapPlaceOrderError(raw, locale);
      return code ? { error: mapped, code } : { error: mapped };
    }

    let orderId = extractOrderId(data);

    if (!orderId && idempotencyKey) {
      const replay = await replayExistingOrder(
        supabase,
        session.id,
        idempotencyKey,
        replayInput
      );
      if (replay?.kind === "match") orderId = replay.orderId;
      if (replay?.kind === "conflict") {
        return conflictActionResult(locale, replay.orderId);
      }
    }

    if (!orderId) {
      console.error("[createOrderAction] RPC returned no order id", {
        data,
        merchantId: input.merchantId,
        addressId: input.addressId,
        itemCount: input.items.length,
      });
      return { error: errorMessage("orderFailed", locale) };
    }

    // Do not revalidate here — it can block the server action response and leave
    // checkout stuck on "Placing order…". Order/merchant lists use Realtime, and
    // the client navigates to the new order detail page after confirmation.
    return { orderId };
  } catch (err) {
    console.error("[createOrderAction] unexpected failure", err);
    const message = err instanceof Error ? err.message : "";
    if (message) {
      const mapped = mapPlaceOrderError(message, locale);
      const code = extractPlaceOrderCode(message);
      if (mapped !== message || code) {
        return code ? { error: mapped, code } : { error: mapped };
      }
    }
    return { error: errorMessage("orderFailed", locale) };
  }
}

export type CheckoutGroupFailure = {
  merchantId: string;
  merchantName: string;
  error: string;
  code?: PlaceOrderCode;
};

export type CheckoutMerchantGroupInput = {
  merchantId: string;
  merchantName: string;
  items: CheckoutItem[];
};

/**
 * One customer checkout attempt, one merchant per group, run concurrently.
 * Not atomic across merchants — every group is attempted regardless of
 * whether another group fails, and each failure is reported on its own
 * (`failures`) so the UI can offer each a matching recovery action instead
 * of only ever surfacing the first failure hit.
 */
export async function createCheckoutOrdersAction(
  locale: string,
  input: {
    addressId: string;
    groups: CheckoutMerchantGroupInput[];
    customerNote?: string;
    idempotencyKey?: string;
  }
): Promise<{
  error?: string;
  code?: PlaceOrderCode;
  orderIds?: string[];
  orderSummaries?: OrderConfirmationSummary[];
  placedMerchantIds?: string[];
  failures?: CheckoutGroupFailure[];
}> {
  const groups = input.groups.filter((group) => group.items.length > 0);
  if (!groups.length) {
    return { error: errorMessage("cartEmpty", locale), code: "cart_empty" };
  }

  if (!input.addressId) {
    return { error: errorMessage("noAddress", locale), code: "no_address" };
  }

  const seen = new Set<string>();
  for (const group of groups) {
    const merchantId = group.merchantId.trim().toLowerCase();
    if (!merchantId || seen.has(merchantId)) {
      return { error: errorMessage("orderFailed", locale) };
    }
    seen.add(merchantId);
  }

  const baseKey = input.idempotencyKey?.trim() || "";

  const settled = await Promise.all(
    groups.map(async (group) => {
      const groupKey = baseKey
        ? merchantGroupIdempotencyKey(baseKey, group.merchantId)
        : null;
      const result = await createOrderAction(locale, {
        merchantId: group.merchantId,
        addressId: input.addressId,
        items: group.items,
        customerNote: input.customerNote,
        idempotencyKey: groupKey ?? undefined,
      });
      return { group, result };
    })
  );

  const orderIds: string[] = [];
  const placedMerchantIds: string[] = [];
  const failures: CheckoutGroupFailure[] = [];

  for (const { group, result } of settled) {
    if (result.error || !result.orderId) {
      failures.push({
        merchantId: group.merchantId,
        merchantName: group.merchantName,
        error: result.error ?? errorMessage("orderFailed", locale),
        code: result.code,
      });
      continue;
    }
    orderIds.push(result.orderId);
    placedMerchantIds.push(group.merchantId);
  }

  // Fetch confirmation-screen data in the same round trip as checkout itself,
  // rather than making the client fetch it again after landing on that screen.
  const orderSummaries = orderIds.length
    ? await getOrderSummariesAction(orderIds)
    : [];

  if (failures.length) {
    return {
      orderIds,
      orderSummaries,
      placedMerchantIds,
      failures,
      error: failures
        .map((f) => (f.merchantName ? `${f.merchantName}: ${f.error}` : f.error))
        .join(" · "),
    };
  }

  return { orderIds, orderSummaries, placedMerchantIds };
}

export type OrderConfirmationSummary = {
  id: string;
  orderNumber: string;
  merchantName: string;
  merchantNameAr: string;
  hasDriver: boolean;
  avgDeliveryMinutes: number | null;
};

/**
 * Read-only lookup for the post-checkout confirmation screen — order number,
 * merchant name and a rough ETA per just-placed order. No rider/vehicle/plate:
 * driver_id is still null immediately after checkout, before the merchant
 * accepts and dispatch assigns a rider.
 */
export async function getOrderSummariesAction(
  orderIds: string[]
): Promise<OrderConfirmationSummary[]> {
  const ids = orderIds.filter(Boolean);
  if (!ids.length) return [];

  const session = await getSessionUser();
  if (!session) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, driver_id, merchants(business_name, business_name_ar, avg_delivery_minutes)"
    )
    .in("id", ids)
    .eq("customer_id", session.id);

  if (error || !data) return [];

  const byId = new Map(
    (
      data as Array<{
        id: string;
        order_number: string;
        driver_id: string | null;
        merchants: {
          business_name: string | null;
          business_name_ar: string | null;
          avg_delivery_minutes: number | null;
        } | null;
      }>
    ).map((row) => [row.id, row])
  );

  return ids
    .map((id) => byId.get(id))
    .filter((row): row is NonNullable<typeof row> => Boolean(row))
    .map((row) => ({
      id: row.id,
      orderNumber: row.order_number,
      merchantName: row.merchants?.business_name ?? "",
      merchantNameAr: row.merchants?.business_name_ar ?? row.merchants?.business_name ?? "",
      hasDriver: Boolean(row.driver_id),
      avgDeliveryMinutes: row.merchants?.avg_delivery_minutes ?? null,
    }));
}

export async function updateOrderStatusAction(
  locale: string,
  orderId: string,
  status: OrderStatus,
  note?: string
): Promise<{ error?: string }> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };

  if (session.role !== "merchant" && session.role !== "admin") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  if (!isOrderStatus(status) || !MERCHANT_ALLOWED_STATUSES.includes(status)) {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const supabase = await createClient();

  const { data: order, error: fetchError } = await supabase
    .from("orders")
    .select(
      "id, merchant_id, status, customer_id, driver_id, order_number, below_min_order, customer_action_required"
    )
    .eq("id", orderId)
    .single();

  if (fetchError || !order) {
    return { error: errorMessage("orderNotFound", locale) };
  }

  const o = order as {
    id: string;
    merchant_id: string;
    status: string;
    customer_id: string;
    driver_id: string | null;
    order_number: string;
    below_min_order?: boolean;
    customer_action_required?: boolean;
  };

  if (status === "ready_for_pickup") {
    if (o.below_min_order) {
      return {
        error:
          locale === "ar"
            ? "لا يمكن تجهيز الطلب وهو أقل من الحد الأدنى. انتظر حتى يضيف العميل منتجات."
            : "This order is below the minimum. Wait until the customer adds products.",
      };
    }
    const qtyBlock = await orderBlocksReadyForPickup(orderId);
    if (qtyBlock.blocked && qtyBlock.reason) {
      return {
        error: readyForPickupBlockMessage(qtyBlock.reason, locale),
      };
    }
  }

  if (!canMerchantTransition(o.status, status)) {
    return {
      error:
        locale === "ar"
          ? "لا يمكن تحديث الحالة بهذا الترتيب."
          : "Invalid status transition.",
    };
  }

  const historyNote = note?.trim() || null;
  if (status === "rejected" && (!historyNote || historyNote.length < 3)) {
    return {
      error:
        locale === "ar"
          ? "يرجى اختيار أو كتابة سبب الرفض."
          : "Please choose or enter a rejection reason.",
    };
  }

  const { data: merchant } = await supabase
    .from("merchants")
    .select("owner_user_id")
    .eq("id", o.merchant_id)
    .single();

  if (
    session.role === "merchant" &&
    (!merchant ||
      (merchant as { owner_user_id: string }).owner_user_id !== session.id)
  ) {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const { error: updateError } = await supabase
    .from("orders")
    .update({ status } as never)
    .eq("id", orderId);

  if (updateError) {
    return { error: updateError.message };
  }

  const { error: historyError } = await supabase
    .from("order_status_history")
    .insert({
      order_id: orderId,
      status,
      changed_by: session.id,
      note: historyNote,
    } as never);

  if (historyError) {
    return { error: historyError.message };
  }

  if (status === "preparing") {
    const admin = createAdminClient();
    await admin.from("order_messages").insert({
      order_id: orderId,
      sender_user_id: session.id,
      sender_role: "merchant",
      kind: "text",
      body:
        locale === "ar"
          ? "بدأ المتجر بتجهيز طلبك والتحقق من المتوفر. سنبلغك إذا كانت أي منتجات غير متوفرة أو بكمية أقل."
          : "The store is now preparing your order and checking stock. We'll notify you if any item is unavailable or only partly available.",
      payload: { status: "preparing" },
    } as never);
  }

  const notice = MERCHANT_STATUS_NOTIFICATION[status];
  if (notice) {
    let bodyEn = `${notice.bodyEn} (${o.order_number})`;
    let bodyAr = `${notice.bodyAr} (${o.order_number})`;
    if (status === "rejected" && historyNote) {
      bodyEn = `${bodyEn} Reason: ${historyNote}`;
      bodyAr = `${bodyAr} السبب: ${historyNote}`;
    }

    const { data: customerProfile } = await supabase
      .from("users")
      .select("locale")
      .eq("id", o.customer_id)
      .maybeSingle();
    const customerLocale =
      (customerProfile as { locale?: string } | null)?.locale === "en"
        ? "en"
        : "ar";

    const admin = createAdminClient();
    await admin.rpc("insert_notification", {
      p_user_id: o.customer_id,
      p_title:
        customerLocale === "ar" ? notice.titleAr : notice.titleEn,
      p_body: customerLocale === "ar" ? bodyAr : bodyEn,
      p_data: { order_id: orderId },
    } as never);

    let driverUserId: string | null = null;
    if (o.driver_id) {
      const { data: driver } = await supabase
        .from("drivers")
        .select("user_id")
        .eq("id", o.driver_id)
        .maybeSingle();
      driverUserId =
        (driver as { user_id?: string } | null)?.user_id ?? null;
    }

    // If no driver on the order yet, notify the assigned delivery driver (if any).
    if (!driverUserId) {
      const { data: delivery } = await supabase
        .from("deliveries")
        .select("driver_id")
        .eq("order_id", orderId)
        .maybeSingle();
      const deliveryDriverId =
        (delivery as { driver_id?: string | null } | null)?.driver_id ?? null;
      if (deliveryDriverId) {
        const { data: driver } = await supabase
          .from("drivers")
          .select("user_id")
          .eq("id", deliveryDriverId)
          .maybeSingle();
        driverUserId =
          (driver as { user_id?: string } | null)?.user_id ?? null;
      }
    }

    if (driverUserId) {
      await admin.rpc("insert_notification", {
        p_user_id: driverUserId,
        p_title: locale === "ar" ? notice.titleAr : notice.titleEn,
        p_body: locale === "ar" ? bodyAr : bodyEn,
        p_data: { order_id: orderId },
      } as never);
    }
  }

  revalidatePath(`/${locale}/merchant/orders`);
  revalidatePath(`/${locale}/merchant/orders/${orderId}`);
  revalidatePath(`/${locale}/orders`);
  revalidatePath(`/${locale}/orders/${orderId}`);
  revalidatePath(`/${locale}/driver`);
  revalidatePath(`/${locale}/driver/orders`);
  revalidatePath(`/${locale}/driver/orders/${orderId}`);

  return {};
}

export async function cancelMerchantOrderAction(
  locale: string,
  orderId: string,
  reasonKey: string,
  customReason?: string
): Promise<{ error?: string }> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "merchant" && session.role !== "admin") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const reasonNote = resolveMerchantCancelReasonNote(
    reasonKey,
    customReason,
    locale
  );
  if (!reasonNote) {
    return {
      error:
        locale === "ar"
          ? "يرجى اختيار سبب الإلغاء أو كتابة السبب."
          : "Please choose a cancel reason or enter one.",
    };
  }

  const supabase = await createClient();
  const { data: order, error: fetchError } = await supabase
    .from("orders")
    .select("id, merchant_id, status, customer_id, driver_id, order_number")
    .eq("id", orderId)
    .single();

  if (fetchError || !order) {
    return { error: errorMessage("orderNotFound", locale) };
  }

  const o = order as {
    id: string;
    merchant_id: string;
    status: string;
    customer_id: string;
    driver_id: string | null;
    order_number: string;
  };

  if (!canMerchantCancelOrder(o.status)) {
    return {
      error:
        locale === "ar"
          ? "لا يمكن إلغاء الطلب في هذه الحالة."
          : "This order can no longer be cancelled.",
    };
  }

  const { data: merchant } = await supabase
    .from("merchants")
    .select("owner_user_id")
    .eq("id", o.merchant_id)
    .maybeSingle();

  if (
    session.role === "merchant" &&
    (!merchant ||
      (merchant as { owner_user_id: string }).owner_user_id !== session.id)
  ) {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const admin = createAdminClient();
  const historyNote =
    locale === "ar"
      ? `ألغى التاجر الطلب: ${reasonNote}`
      : `Cancelled by merchant: ${reasonNote}`;

  const { error: updateError } = await admin
    .from("orders")
    .update({ status: "cancelled" } as never)
    .eq("id", orderId);

  if (updateError) return { error: updateError.message };

  await admin.from("order_status_history").insert({
    order_id: orderId,
    status: "cancelled",
    changed_by: session.id,
    note: historyNote,
  } as never);

  const { data: items } = await admin
    .from("order_items")
    .select("product_id, quantity")
    .eq("order_id", orderId);

  for (const item of (items ?? []) as Array<{
    product_id: string | null;
    quantity: number;
  }>) {
    if (!item.product_id || !item.quantity) continue;
    const { data: product } = await admin
      .from("merchant_products")
      .select("stock_qty")
      .eq("id", item.product_id)
      .maybeSingle();
    if (!product) continue;
    const nextStock =
      ((product as { stock_qty: number }).stock_qty ?? 0) + item.quantity;
    await admin
      .from("merchant_products")
      .update({
        stock_qty: nextStock,
        is_available: nextStock > 0,
      } as never)
      .eq("id", item.product_id);
  }

  const { data: delivery } = await admin
    .from("deliveries")
    .select("id, driver_id, status")
    .eq("order_id", orderId)
    .maybeSingle();

  if (
    delivery &&
    !["delivered", "failed_delivery"].includes(
      (delivery as { status: string }).status
    )
  ) {
    await admin
      .from("deliveries")
      .update({
        status: "failed_delivery",
        failed_at: new Date().toISOString(),
        failure_note: historyNote,
      } as never)
      .eq("id", (delivery as { id: string }).id);
  }

  const { data: customerProfile } = await admin
    .from("users")
    .select("locale")
    .eq("id", o.customer_id)
    .maybeSingle();
  const customerLocale =
    (customerProfile as { locale?: string } | null)?.locale === "en"
      ? "en"
      : "ar";

  await admin.rpc("insert_notification", {
    p_user_id: o.customer_id,
    p_title:
      customerLocale === "ar" ? "تم إلغاء الطلب" : "Order cancelled",
    p_body:
      customerLocale === "ar"
        ? `ألغى المتجر الطلب ${o.order_number}. السبب: ${reasonNote}`
        : `The store cancelled order ${o.order_number}. Reason: ${reasonNote}`,
    p_data: { order_id: orderId },
  } as never);

  let driverUserId: string | null = null;
  const driverId =
    o.driver_id ??
    (delivery as { driver_id?: string | null } | null)?.driver_id ??
    null;
  if (driverId) {
    const { data: driver } = await admin
      .from("drivers")
      .select("user_id")
      .eq("id", driverId)
      .maybeSingle();
    driverUserId = (driver as { user_id?: string } | null)?.user_id ?? null;
  }

  if (driverUserId) {
    await admin.rpc("insert_notification", {
      p_user_id: driverUserId,
      p_title: locale === "ar" ? "تم إلغاء الطلب" : "Order cancelled",
      p_body:
        locale === "ar"
          ? `ألغى المتجر الطلب ${o.order_number}.`
          : `The store cancelled order ${o.order_number}.`,
      p_data: { order_id: orderId },
    } as never);
  }

  revalidatePath(`/${locale}/merchant/orders`);
  revalidatePath(`/${locale}/merchant/orders/${orderId}`);
  revalidatePath(`/${locale}/orders`);
  revalidatePath(`/${locale}/orders/${orderId}`);
  revalidatePath(`/${locale}/driver`);
  revalidatePath(`/${locale}/driver/orders`);
  revalidatePath(`/${locale}/driver/orders/${orderId}`);

  return {};
}

export async function cancelCustomerOrderAction(
  locale: string,
  orderId: string
): Promise<{ error?: string }> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "customer") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const supabase = await createClient();
  const { data: order, error: fetchError } = await supabase
    .from("orders")
    .select("id, customer_id, merchant_id, status, order_number, driver_id")
    .eq("id", orderId)
    .eq("customer_id", session.id)
    .single();

  if (fetchError || !order) {
    return { error: errorMessage("orderNotFound", locale) };
  }

  const o = order as {
    id: string;
    customer_id: string;
    merchant_id: string;
    status: string;
    order_number: string;
    driver_id: string | null;
  };

  if (!canCustomerCancelOrder(o.status)) {
    return {
      error:
        locale === "ar"
          ? "لا يمكن إلغاء الطلب بعد استلام السائق له."
          : "This order can no longer be cancelled after the driver has picked it up.",
    };
  }

  // Customer has no UPDATE RLS on orders — use service role after ownership checks.
  const admin = createAdminClient();

  const { error: updateError } = await admin
    .from("orders")
    .update({ status: "cancelled" } as never)
    .eq("id", orderId)
    .eq("customer_id", session.id);

  if (updateError) return { error: updateError.message };

  await admin.from("order_status_history").insert({
    order_id: orderId,
    status: "cancelled",
    changed_by: session.id,
    note:
      locale === "ar"
        ? "ألغى العميل الطلب"
        : "Cancelled by customer",
  } as never);

  // Best-effort: restore stock for cancelled line items.
  const { data: items } = await admin
    .from("order_items")
    .select("product_id, quantity")
    .eq("order_id", orderId);

  for (const item of (items ?? []) as Array<{
    product_id: string | null;
    quantity: number;
  }>) {
    if (!item.product_id || !item.quantity) continue;
    const { data: product } = await admin
      .from("merchant_products")
      .select("stock_qty")
      .eq("id", item.product_id)
      .maybeSingle();
    if (!product) continue;
    const nextStock =
      ((product as { stock_qty: number }).stock_qty ?? 0) + item.quantity;
    await admin
      .from("merchant_products")
      .update({
        stock_qty: nextStock,
        is_available: nextStock > 0,
      } as never)
      .eq("id", item.product_id);
  }

  const { data: delivery } = await admin
    .from("deliveries")
    .select("id, driver_id, status")
    .eq("order_id", orderId)
    .maybeSingle();

  if (
    delivery &&
    !["delivered", "failed_delivery"].includes(
      (delivery as { status: string }).status
    )
  ) {
    await admin
      .from("deliveries")
      .update({
        status: "failed_delivery",
        failed_at: new Date().toISOString(),
        failure_note:
          locale === "ar"
            ? "ألغى العميل الطلب"
            : "Cancelled by customer",
      } as never)
      .eq("id", (delivery as { id: string }).id);
  }

  const { data: merchant } = await admin
    .from("merchants")
    .select("owner_user_id")
    .eq("id", o.merchant_id)
    .maybeSingle();

  if (merchant) {
    await admin.rpc("insert_notification", {
      p_user_id: (merchant as { owner_user_id: string }).owner_user_id,
      p_title: locale === "ar" ? "تم إلغاء الطلب" : "Order cancelled",
      p_body:
        locale === "ar"
          ? `ألغى العميل الطلب ${o.order_number}.`
          : `Customer cancelled order ${o.order_number}.`,
      p_data: { order_id: orderId },
    } as never);
  }

  const driverId =
    o.driver_id ??
    (delivery as { driver_id?: string | null } | null)?.driver_id ??
    null;
  if (driverId) {
    const { data: driver } = await admin
      .from("drivers")
      .select("user_id")
      .eq("id", driverId)
      .maybeSingle();
    if (driver) {
      await admin.rpc("insert_notification", {
        p_user_id: (driver as { user_id: string }).user_id,
        p_title: locale === "ar" ? "تم إلغاء الطلب" : "Order cancelled",
        p_body:
          locale === "ar"
            ? `تم إلغاء الطلب ${o.order_number} من قبل العميل.`
            : `Order ${o.order_number} was cancelled by the customer.`,
        p_data: { order_id: orderId },
      } as never);
    }
  }

  revalidatePath(`/${locale}/orders`);
  revalidatePath(`/${locale}/orders/${orderId}`);
  revalidatePath(`/${locale}/merchant/orders`);
  revalidatePath(`/${locale}/merchant/orders/${orderId}`);
  revalidatePath(`/${locale}/driver`);
  revalidatePath(`/${locale}/driver/orders`);

  return {};
}
