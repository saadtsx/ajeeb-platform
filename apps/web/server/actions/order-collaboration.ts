"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth/get-session";
import { createAdminClient } from "@/lib/supabase/admin";
import { errorMessage } from "@/lib/errors/messages";
import {
  canEditOrderItems,
  canMerchantPickItems,
  type CollaborationCatalogProduct,
  type OrderMessageKind,
} from "@/lib/orders/collaboration";

type ActionResult = {
  error?: string;
  belowMinOrder?: boolean;
  minOrderSar?: number;
  subtotalSar?: number;
  totalSar?: number;
};

type OrderRow = {
  id: string;
  merchant_id: string;
  customer_id: string;
  status: string;
  order_number: string;
  customer_action_required?: boolean;
  below_min_order?: boolean;
};

async function loadOrder(orderId: string): Promise<OrderRow | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("orders")
    .select(
      "id, merchant_id, customer_id, status, order_number, customer_action_required, below_min_order"
    )
    .eq("id", orderId)
    .maybeSingle();
  return (data as OrderRow | null) ?? null;
}

async function assertParticipant(
  sessionId: string,
  role: string,
  order: OrderRow
): Promise<"customer" | "merchant" | null> {
  if (role === "customer" && order.customer_id === sessionId) return "customer";
  if (role === "merchant") {
    const admin = createAdminClient();
    const { data } = await admin
      .from("merchants")
      .select("owner_user_id")
      .eq("id", order.merchant_id)
      .maybeSingle();
    if ((data as { owner_user_id?: string } | null)?.owner_user_id === sessionId) {
      return "merchant";
    }
  }
  return null;
}

async function insertMessage(input: {
  orderId: string;
  senderUserId: string;
  senderRole: "customer" | "merchant";
  kind: OrderMessageKind;
  body: string;
  payload?: Record<string, unknown>;
}) {
  const admin = createAdminClient();
  await admin.from("order_messages").insert({
    order_id: input.orderId,
    sender_user_id: input.senderUserId,
    sender_role: input.senderRole,
    kind: input.kind,
    body: input.body,
    payload: input.payload ?? {},
  } as never);
}

async function recalcTotals(orderId: string): Promise<{
  subtotal: number;
  total: number;
  belowMin: boolean;
  minOrder: number;
}> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("recalculate_order_totals", {
    p_order_id: orderId,
  } as never);
  if (error) {
    throw new Error(error.message);
  }
  const row = Array.isArray(data) ? data[0] : data;
  return {
    subtotal: Number((row as { subtotal_sar?: number })?.subtotal_sar ?? 0),
    total: Number((row as { total_sar?: number })?.total_sar ?? 0),
    belowMin: Boolean((row as { below_min_order?: boolean })?.below_min_order),
    minOrder: Number((row as { min_order_sar?: number })?.min_order_sar ?? 0),
  };
}

async function setCustomerActionRequired(orderId: string, required: boolean) {
  const admin = createAdminClient();
  await admin
    .from("orders")
    .update({ customer_action_required: required } as never)
    .eq("id", orderId);
}

async function syncCustomerActionAfterQtyResponses(orderId: string) {
  const admin = createAdminClient();
  const { data: pending } = await admin
    .from("order_change_requests")
    .select("id")
    .eq("order_id", orderId)
    .eq("status", "pending");
  const totals = await recalcTotals(orderId);
  const stillPending = (pending ?? []).length > 0;

  if (stillPending || totals.belowMin) {
    await setCustomerActionRequired(orderId, true);
    return;
  }

  const { data: storeUpdates } = await admin
    .from("order_messages")
    .select("id")
    .eq("order_id", orderId)
    .eq("kind", "substitution_proposed")
    .limit(1);

  if ((storeUpdates ?? []).length > 0) {
    await setCustomerActionRequired(orderId, true);
    return;
  }

  await setCustomerActionRequired(orderId, false);
}

async function notifyUser(userId: string, title: string, body: string, orderId: string) {
  const admin = createAdminClient();
  await admin.rpc("insert_notification", {
    p_user_id: userId,
    p_title: title,
    p_body: body,
    p_data: { order_id: orderId },
  } as never);
}

async function notifyMerchantQtyDecision(
  locale: string,
  order: OrderRow,
  productName: string,
  decision: "accepted_revised_qty" | "removed_item",
  remainingQty: number,
  originalQty: number
) {
  const admin = createAdminClient();
  const { data: merchant } = await admin
    .from("merchants")
    .select("owner_user_id")
    .eq("id", order.merchant_id)
    .maybeSingle();
  const ownerId = (merchant as { owner_user_id?: string } | null)?.owner_user_id;
  if (!ownerId) return;

  const title =
    locale === "ar" ? "رد العميل على الطلب" : "Customer replied on order";
  const body =
    decision === "removed_item"
      ? locale === "ar"
        ? `أزال العميل ${productName} من الطلب ${order.order_number}.`
        : `Customer removed ${productName} from order ${order.order_number}.`
      : locale === "ar"
        ? `وافق العميل على الكمية ${remainingQty} من ${originalQty} لـ ${productName} (طلب ${order.order_number}).`
        : `Customer accepted revised qty ${remainingQty} of ${originalQty} for ${productName} on order ${order.order_number}.`;

  await notifyUser(ownerId, title, body, order.id);
}

function revalidateOrder(locale: string, orderId: string) {
  revalidatePath(`/${locale}/orders`);
  revalidatePath(`/${locale}/orders/${orderId}`);
  revalidatePath(`/${locale}/merchant/orders`);
  revalidatePath(`/${locale}/merchant/orders/${orderId}`);
}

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

async function ensureDraftsForOrphanPartialPicks(
  locale: string,
  orderId: string,
  senderUserId: string
): Promise<number> {
  const admin = createAdminClient();
  const { data: items } = await admin
    .from("order_items")
    .select("id, product_name, quantity, picked_qty, merchant_suggested")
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

  let created = 0;
  for (const row of (items ?? []) as Array<{
    id: string;
    product_name: string;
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
    if (picked <= 0 || picked >= row.quantity) continue;

    const message =
      locale === "ar"
        ? `طلبت ${row.quantity} من ${row.product_name} والمتجر يستطيع توصيل ${picked} فقط.`
        : `You ordered ${row.quantity} of ${row.product_name} but the merchant can deliver only ${picked}.`;

    const { error } = await admin.from("order_change_requests").insert({
      order_id: orderId,
      requested_by: senderUserId,
      status: "draft",
      message,
      proposed_items: {
        kind: "qty_revision",
        original_item_id: row.id,
        original_name: row.product_name,
        original_qty: row.quantity,
        remaining_qty: picked,
        substitute_product_id: null,
        substitute_name: null,
        substitute_qty: Math.max(1, row.quantity - picked),
        substitute_unit_price: 0,
        options: [],
      },
    } as never);
    if (error) throw new Error(error.message);
    created += 1;
  }

  return created;
}

async function submitDraftPickUpdates(
  locale: string,
  orderId: string,
  order: OrderRow,
  senderUserId: string
): Promise<boolean> {
  const admin = createAdminClient();
  const { data: drafts } = await admin
    .from("order_change_requests")
    .select("id, message, proposed_items")
    .eq("order_id", orderId)
    .eq("status", "draft")
    .order("created_at", { ascending: true });

  const rows = (drafts ?? []) as Array<{
    id: string;
    message: string;
    proposed_items?: Record<string, unknown>;
  }>;
  if (rows.length === 0) return false;

  for (const row of rows) {
    const { error } = await admin
      .from("order_change_requests")
      .update({ status: "pending" } as never)
      .eq("id", row.id);
    if (error) throw new Error(error.message);

    const proposed = row.proposed_items ?? {};
    await insertMessage({
      orderId,
      senderUserId,
      senderRole: "merchant",
      kind: "substitution_proposed",
      body: row.message,
      payload: {
        originalName: proposed.original_name,
        remainingQty: proposed.remaining_qty,
      },
    });
  }

  const { data: customer } = await admin
    .from("users")
    .select("locale")
    .eq("id", order.customer_id)
    .maybeSingle();
  const customerLocale =
    (customer as { locale?: string } | null)?.locale === "en" ? "en" : "ar";

  await setCustomerActionRequired(orderId, true);
  await notifyUser(
    order.customer_id,
    customerLocale === "ar" ? "تحديث على طلبك" : "Update on your order",
    customerLocale === "ar"
      ? `المتجر حدّث بعض المنتجات في طلبك ${order.order_number}. افتح الطلب للرد.`
      : `The store updated some items on order ${order.order_number}. Open the order to reply.`,
    orderId
  );
  return true;
}

async function maybeSubmitDraftPickUpdates(
  locale: string,
  orderId: string,
  order: OrderRow,
  senderUserId: string
): Promise<void> {
  if ((await countUnresolvedMerchantPickItems(orderId)) > 0) return;
  await ensureDraftsForOrphanPartialPicks(locale, orderId, senderUserId);
  await submitDraftPickUpdates(locale, orderId, order, senderUserId);
}

async function maybeAnnounceMinOrder(
  locale: string,
  order: OrderRow,
  senderUserId: string,
  senderRole: "customer" | "merchant",
  totals: { belowMin: boolean; minOrder: number }
) {
  if (!totals.belowMin) {
    if (order.below_min_order) {
      await insertMessage({
        orderId: order.id,
        senderUserId,
        senderRole,
        kind: "min_order_met",
        body:
          locale === "ar"
            ? "وصل الطلب للحد الأدنى."
            : "The order now meets the minimum.",
        payload: { minOrderSar: totals.minOrder },
      });
    }
    return;
  }

  await insertMessage({
    orderId: order.id,
    senderUserId,
    senderRole,
    kind: "below_min_order",
    body:
      locale === "ar"
        ? "إجمالي الطلب أقل من الحد الأدنى. أضف منتجات للمتابعة."
        : "Order total is below the store minimum. Add products to continue.",
    payload: { minOrderSar: totals.minOrder },
  });
  await setCustomerActionRequired(order.id, true);
}

export async function sendOrderChatMessageAction(
  locale: string,
  orderId: string,
  body: string
): Promise<ActionResult> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };

  const text = body.trim();
  if (text.length < 1 || text.length > 500) {
    return {
      error:
        locale === "ar"
          ? "اكتب رسالة (حتى 500 حرف)."
          : "Enter a message (up to 500 characters).",
    };
  }

  const order = await loadOrder(orderId);
  if (!order) return { error: errorMessage("orderNotFound", locale) };

  const party = await assertParticipant(session.id, session.role, order);
  if (!party) return { error: errorMessage("notAuthorized", locale) };
  if (!canEditOrderItems(order.status)) {
    return {
      error:
        locale === "ar"
          ? "لا يمكن المراسلة بعد تجهيز الطلب."
          : "Chat is only available while the order is being prepared.",
    };
  }

  await insertMessage({
    orderId,
    senderUserId: session.id,
    senderRole: party,
    kind: "text",
    body: text,
  });

  if (party === "merchant") {
    await setCustomerActionRequired(orderId, true);
    const { data: customer } = await createAdminClient()
      .from("users")
      .select("locale")
      .eq("id", order.customer_id)
      .maybeSingle();
    const customerLocale =
      (customer as { locale?: string } | null)?.locale === "en" ? "en" : "ar";
    await notifyUser(
      order.customer_id,
      customerLocale === "ar" ? "رسالة من المتجر" : "Message from the store",
      customerLocale === "ar"
        ? `المتجر أرسل رسالة بخصوص الطلب ${order.order_number}.`
        : `The store sent a message about order ${order.order_number}.`,
      orderId
    );
  } else {
    const admin = createAdminClient();
    const { data: pending } = await admin
      .from("order_change_requests")
      .select("id")
      .eq("order_id", orderId)
      .eq("status", "pending");
    const { data: latest } = await admin
      .from("orders")
      .select("below_min_order")
      .eq("id", orderId)
      .maybeSingle();
    await setCustomerActionRequired(
      orderId,
      (pending ?? []).length > 0 ||
        Boolean((latest as { below_min_order?: boolean } | null)?.below_min_order)
    );
    const { data: merchant } = await admin
      .from("merchants")
      .select("owner_user_id")
      .eq("id", order.merchant_id)
      .maybeSingle();
    const ownerId = (merchant as { owner_user_id?: string } | null)?.owner_user_id;
    if (ownerId) {
      await notifyUser(
        ownerId,
        locale === "ar" ? "رد من العميل" : "Customer replied",
        locale === "ar"
          ? `العميل رد على الطلب ${order.order_number}.`
          : `The customer replied on order ${order.order_number}.`,
        orderId
      );
    }
  }

  revalidateOrder(locale, orderId);
  return {};
}

export async function pickOrderItemAction(
  locale: string,
  orderId: string,
  itemId: string,
  qty: number
): Promise<ActionResult> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "merchant") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const order = await loadOrder(orderId);
  if (!order) return { error: errorMessage("orderNotFound", locale) };
  const party = await assertParticipant(session.id, session.role, order);
  if (party !== "merchant") return { error: errorMessage("notAuthorized", locale) };
  if (!canMerchantPickItems(order.status)) {
    return {
      error:
        locale === "ar"
          ? "اضغط «قيد التحضير» لبدء تجهيز المنتجات من الرف."
          : "Mark the order as Preparing before picking items from the shelf.",
    };
  }

  const admin = createAdminClient();
  const { data: item } = await admin
    .from("order_items")
    .select("id, quantity, picked_qty, product_name")
    .eq("id", itemId)
    .eq("order_id", orderId)
    .maybeSingle();
  if (!item) return { error: errorMessage("orderNotFound", locale) };

  const line = item as {
    quantity: number;
    picked_qty?: number;
    product_name: string;
  };
  const current = Math.min(Number(line.picked_qty ?? 0), line.quantity);
  const next = Math.min(line.quantity, Math.max(0, Math.floor(qty)));
  if (next === current) return {};

  await admin
    .from("order_items")
    .update({ picked_qty: next } as never)
    .eq("id", itemId);

  await maybeSubmitDraftPickUpdates(locale, orderId, order, session.id);
  revalidateOrder(locale, orderId);
  return {};
}

export async function getSubstituteProductsAction(
  locale: string,
  orderId: string,
  itemId: string
): Promise<{ error?: string; products?: CollaborationCatalogProduct[] }> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };

  const order = await loadOrder(orderId);
  if (!order) return { error: errorMessage("orderNotFound", locale) };
  const party = await assertParticipant(session.id, session.role, order);
  if (!party) return { error: errorMessage("notAuthorized", locale) };

  const admin = createAdminClient();
  const { data: item } = await admin
    .from("order_items")
    .select("merchant_product_id")
    .eq("id", itemId)
    .eq("order_id", orderId)
    .maybeSingle();
  if (!item) return { error: errorMessage("orderNotFound", locale) };

  const originalProductId = (item as { merchant_product_id: string })
    .merchant_product_id;
  const { data: original } = await admin
    .from("merchant_products")
    .select("id, product_master_id")
    .eq("id", originalProductId)
    .maybeSingle();

  let categoryId: string | null = null;
  const masterId = (original as { product_master_id?: string | null } | null)
    ?.product_master_id;
  if (masterId) {
    const { data: master } = await admin
      .from("product_master")
      .select("category_id")
      .eq("id", masterId)
      .maybeSingle();
    categoryId = (master as { category_id?: string | null } | null)?.category_id ?? null;
  }

  const { data: catalog } = await admin
    .from("merchant_products")
    .select(
      "id, name_ar, name_en, price_sar, stock_qty, is_available, image_url, product_master_id"
    )
    .eq("merchant_id", order.merchant_id)
    .eq("is_available", true)
    .gt("stock_qty", 0)
    .neq("id", originalProductId)
    .limit(80);

  const rows = (catalog ?? []) as Array<{
    id: string;
    name_ar: string | null;
    name_en: string | null;
    price_sar: number | string;
    stock_qty: number | null;
    image_url: string | null;
    product_master_id: string | null;
  }>;

  const masterIds = [
    ...new Set(rows.map((row) => row.product_master_id).filter(Boolean)),
  ] as string[];
  const categoryByMaster = new Map<string, string | null>();
  if (masterIds.length > 0) {
    const { data: masters } = await admin
      .from("product_master")
      .select("id, category_id")
      .in("id", masterIds);
    for (const master of (masters ?? []) as Array<{
      id: string;
      category_id: string | null;
    }>) {
      categoryByMaster.set(master.id, master.category_id);
    }
  }

  const ar = locale === "ar";
  const mapped: CollaborationCatalogProduct[] = rows.map((row) => ({
    id: row.id,
    name: ar
      ? row.name_ar || row.name_en || "Product"
      : row.name_en || row.name_ar || "Product",
    priceSar: Number(row.price_sar),
    stockQty: Number(row.stock_qty ?? 0),
    imageUrl: row.image_url,
  }));

  const sameCategory = mapped.filter((product, index) => {
    const row = rows[index];
    if (!categoryId || !row.product_master_id) return false;
    return categoryByMaster.get(row.product_master_id) === categoryId;
  });

  const products = (
    sameCategory.length >= 3
      ? sameCategory
      : [
          ...sameCategory,
          ...mapped.filter(
            (product) => !sameCategory.some((row) => row.id === product.id)
          ),
        ]
  ).slice(0, 12);

  return { products };
}

export async function markItemOutOfStockAction(
  locale: string,
  orderId: string,
  itemId: string
): Promise<ActionResult> {
  const admin = createAdminClient();
  const { data: item } = await admin
    .from("order_items")
    .select("quantity, picked_qty")
    .eq("id", itemId)
    .maybeSingle();
  const line = item as { quantity?: number; picked_qty?: number } | null;
  const picked = Math.min(
    Math.max(Number(line?.picked_qty ?? 0), 0),
    Number(line?.quantity ?? 0)
  );
  return proposeOrderSubstitutionAction(
    locale,
    orderId,
    itemId,
    [],
    picked,
    undefined,
    { deferCustomerNotify: true }
  );
}

export async function reportOrderItemShortageAction(
  locale: string,
  orderId: string,
  itemId: string,
  availableQty: number,
  note?: string
): Promise<ActionResult> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "merchant") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const order = await loadOrder(orderId);
  if (!order) return { error: errorMessage("orderNotFound", locale) };
  const party = await assertParticipant(session.id, session.role, order);
  if (party !== "merchant") return { error: errorMessage("notAuthorized", locale) };
  if (!canMerchantPickItems(order.status)) {
    return {
      error:
        locale === "ar"
          ? "اضغط «قيد التحضير» لبدء تجهيز المنتجات من الرف."
          : "Mark the order as Preparing before picking items from the shelf.",
    };
  }

  const admin = createAdminClient();
  const { data: item } = await admin
    .from("order_items")
    .select("id, product_name, quantity, unit_price_sar, merchant_product_id")
    .eq("id", itemId)
    .eq("order_id", orderId)
    .maybeSingle();

  if (!item) return { error: errorMessage("orderNotFound", locale) };
  const line = item as {
    product_name: string;
    quantity: number;
    unit_price_sar: number;
    merchant_product_id: string;
  };

  const nextQty = Math.max(0, Math.floor(availableQty));
  if (nextQty >= line.quantity) {
    return {
      error:
        locale === "ar"
          ? "أدخل كمية أقل من الكمية الحالية."
          : "Enter a quantity lower than the current amount.",
    };
  }

  const released = line.quantity - nextQty;
  if (nextQty === 0) {
    await admin.from("order_items").delete().eq("id", itemId);
  } else {
    await admin
      .from("order_items")
      .update({
        quantity: nextQty,
        line_total_sar: nextQty * Number(line.unit_price_sar),
      } as never)
      .eq("id", itemId);
  }

  const { data: product } = await admin
    .from("merchant_products")
    .select("stock_qty")
    .eq("id", line.merchant_product_id)
    .maybeSingle();
  if (product) {
    const stock = Number((product as { stock_qty: number }).stock_qty ?? 0) + released;
    await admin
      .from("merchant_products")
      .update({ stock_qty: stock, is_available: stock > 0 } as never)
      .eq("id", line.merchant_product_id);
  }

  const totals = await recalcTotals(orderId);
  const extra = (note ?? "").trim();
  const body =
    locale === "ar"
      ? nextQty === 0
        ? `المنتج غير متوفر: ${line.product_name}.`
        : `الكمية المتوفرة من ${line.product_name} هي ${nextQty} فقط.`
      : nextQty === 0
        ? `${line.product_name} is unavailable.`
        : `Only ${nextQty} of ${line.product_name} is available.`;

  await insertMessage({
    orderId,
    senderUserId: session.id,
    senderRole: "merchant",
    kind: "qty_issue",
    body: extra ? `${body} ${extra}` : body,
    payload: {
      productName: line.product_name,
      previousQty: line.quantity,
      quantity: nextQty,
    },
  });

  await setCustomerActionRequired(orderId, true);
  await maybeAnnounceMinOrder(locale, order, session.id, "merchant", totals);

  const { data: customer } = await admin
    .from("users")
    .select("locale")
    .eq("id", order.customer_id)
    .maybeSingle();
  const customerLocale =
    (customer as { locale?: string } | null)?.locale === "en" ? "en" : "ar";
  await notifyUser(
    order.customer_id,
    customerLocale === "ar" ? "تحديث على طلبك" : "Update on your order",
    customerLocale === "ar"
      ? `المتجر عدّل منتجات الطلب ${order.order_number}.`
      : `The store updated items on order ${order.order_number}.`,
    orderId
  );

  revalidateOrder(locale, orderId);
  return {
    belowMinOrder: totals.belowMin,
    minOrderSar: totals.minOrder,
    subtotalSar: totals.subtotal,
    totalSar: totals.total,
  };
}

export async function proposeOrderSubstitutionAction(
  locale: string,
  orderId: string,
  itemId: string,
  substituteProductIds: string[],
  remainingQty: number,
  note?: string,
  actionOptions?: { deferCustomerNotify?: boolean }
): Promise<ActionResult> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "merchant") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const order = await loadOrder(orderId);
  if (!order) return { error: errorMessage("orderNotFound", locale) };
  const party = await assertParticipant(session.id, session.role, order);
  if (party !== "merchant") return { error: errorMessage("notAuthorized", locale) };
  if (!canMerchantPickItems(order.status)) {
    return {
      error:
        locale === "ar"
          ? "اضغط «قيد التحضير» لبدء تجهيز المنتجات من الرف."
          : "Mark the order as Preparing before picking items from the shelf.",
    };
  }

  const uniqueIds: string[] = [];
  void substituteProductIds;
  const keep = Math.max(0, Math.floor(remainingQty));
  const deferCustomerNotify = actionOptions?.deferCustomerNotify ?? false;
  const requestStatus = deferCustomerNotify ? "draft" : "pending";

  const admin = createAdminClient();
  const { data: item } = await admin
    .from("order_items")
    .select("id, product_name, quantity, merchant_product_id, picked_qty")
    .eq("id", itemId)
    .eq("order_id", orderId)
    .maybeSingle();
  if (!item) return { error: errorMessage("orderNotFound", locale) };
  const line = item as {
    product_name: string;
    quantity: number;
    merchant_product_id: string;
    picked_qty?: number;
  };
  if (keep > line.quantity) {
    return {
      error:
        locale === "ar"
          ? "الكمية المتوفرة لا يمكن أن تتجاوز الكمية المطلوبة."
          : "Available quantity cannot exceed the ordered amount.",
    };
  }
  if (keep === line.quantity) {
    await admin
      .from("order_items")
      .update({ picked_qty: keep } as never)
      .eq("id", itemId);
    await maybeSubmitDraftPickUpdates(locale, orderId, order, session.id);
    revalidateOrder(locale, orderId);
    return {};
  }

  const replaceQty = Math.max(1, line.quantity - keep);
  const options: Array<{
    product_id: string;
    name: string;
    qty: number;
    unit_price: number;
    description: string | null;
    image_url: string | null;
  }> = [];

  if (uniqueIds.length > 0) {
    const { data: products } = await admin
      .from("merchant_products")
      .select(
        "id, name_ar, name_en, description, price_sar, stock_qty, is_available, merchant_id, image_url, product_master(description_ar, description_en)"
      )
      .eq("merchant_id", order.merchant_id)
      .in("id", uniqueIds);

    const loaded = (products ?? []) as Array<{
      id: string;
      name_ar: string | null;
      name_en: string | null;
      description: string | null;
      price_sar: number;
      stock_qty: number;
      is_available: boolean | null;
      image_url: string | null;
      product_master:
        | { description_ar?: string | null; description_en?: string | null }
        | { description_ar?: string | null; description_en?: string | null }[]
        | null;
    }>;
    if (loaded.length !== uniqueIds.length) {
      return { error: errorMessage("productUnavailable", locale) };
    }

    for (const id of uniqueIds) {
      const product = loaded.find((row) => row.id === id)!;
      const name =
        locale === "ar"
          ? product.name_ar || product.name_en || "Product"
          : product.name_en || product.name_ar || "Product";
      const master = Array.isArray(product.product_master)
        ? product.product_master[0]
        : product.product_master;
      const fromMaster =
        locale === "ar"
          ? master?.description_ar?.trim() || master?.description_en?.trim()
          : master?.description_en?.trim() || master?.description_ar?.trim();
      options.push({
        product_id: product.id,
        name,
        qty: 1,
        unit_price: Number(product.price_sar),
        description: fromMaster || product.description?.trim() || null,
        image_url: product.image_url,
      });
    }
  }

  const names = options.map((option) => option.name).join(", ");
  const message =
    (note ?? "").trim() ||
    (keep <= 0
      ? locale === "ar"
        ? `${line.product_name} غير متوفر في المتجر.`
        : `${line.product_name} is not in stock.`
      : locale === "ar"
        ? `طلبت ${line.quantity} من ${line.product_name} والمتجر يستطيع توصيل ${keep} فقط.`
        : `You ordered ${line.quantity} of ${line.product_name} but the merchant can deliver only ${keep}.`);

  const primary = options[0];
  const proposedPayload = {
    kind: options.length ? "substitution" : "qty_revision",
    original_item_id: itemId,
    original_name: line.product_name,
    original_qty: line.quantity,
    remaining_qty: keep,
    substitute_product_id: primary?.product_id ?? null,
    substitute_name: primary?.name ?? null,
    substitute_qty: primary?.qty ?? replaceQty,
    substitute_unit_price: primary?.unit_price ?? 0,
    options,
  };

  const { data: existingRows } = await admin
    .from("order_change_requests")
    .select("id, proposed_items, status")
    .eq("order_id", orderId)
    .in("status", deferCustomerNotify ? ["draft"] : ["pending", "draft"]);

  const existingId = (
    (existingRows ?? []) as Array<{
      id: string;
      proposed_items?: Record<string, unknown>;
    }>
  ).find((row) => {
    const current = row.proposed_items ?? {};
    return String(current.original_item_id ?? "") === itemId;
  })?.id;

  if (existingId) {
    const { error: updateError } = await admin
      .from("order_change_requests")
      .update({
        message,
        proposed_items: proposedPayload,
        status: requestStatus,
      } as never)
      .eq("id", existingId);
    if (updateError) return { error: updateError.message };
  } else {
    const { error: insertError } = await admin.from("order_change_requests").insert({
      order_id: orderId,
      requested_by: session.id,
      status: requestStatus,
      message,
      proposed_items: proposedPayload,
    } as never);
    if (insertError) return { error: insertError.message };
  }

  await admin
    .from("order_items")
    .update({ picked_qty: keep } as never)
    .eq("id", itemId);

  if (!deferCustomerNotify) {
    await insertMessage({
      orderId,
      senderUserId: session.id,
      senderRole: "merchant",
      kind: "substitution_proposed",
      body: message,
      payload: {
        originalName: line.product_name,
        substituteName: names,
        substituteQty: replaceQty,
        remainingQty: keep,
        optionNames: options.map((option) => option.name),
        options: options.map((option) => ({
          productId: option.product_id,
          name: option.name,
          description: option.description,
          unitPrice: option.unit_price,
        })),
      },
    });
    await setCustomerActionRequired(orderId, true);

    const { data: customer } = await admin
      .from("users")
      .select("locale")
      .eq("id", order.customer_id)
      .maybeSingle();
    const customerLocale =
      (customer as { locale?: string } | null)?.locale === "en" ? "en" : "ar";
    await notifyUser(
      order.customer_id,
      customerLocale === "ar" ? "تحديث الكمية" : "Quantity update",
      customerLocale === "ar"
        ? `المتجر يستطيع توصيل جزء من طلبك ${order.order_number}. افتح الطلب للرد.`
        : `The store can only deliver part of order ${order.order_number}. Open the order to reply.`,
      orderId
    );
  } else {
    await maybeSubmitDraftPickUpdates(locale, orderId, order, session.id);
  }

  revalidateOrder(locale, orderId);
  return {};
}

export async function submitMerchantPickUpdatesAction(
  locale: string,
  orderId: string
): Promise<ActionResult> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "merchant") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const order = await loadOrder(orderId);
  if (!order) return { error: errorMessage("orderNotFound", locale) };
  const party = await assertParticipant(session.id, session.role, order);
  if (party !== "merchant") return { error: errorMessage("notAuthorized", locale) };
  if (!canMerchantPickItems(order.status)) {
    return { error: errorMessage("notAuthorized", locale) };
  }

  if ((await countUnresolvedMerchantPickItems(orderId)) > 0) {
    return {
      error:
        locale === "ar"
          ? "أنهِ تجهيز كل المنتجات قبل إبلاغ العميل."
          : "Finish picking every product before notifying the customer.",
    };
  }

  await ensureDraftsForOrphanPartialPicks(locale, orderId, session.id);
  await submitDraftPickUpdates(locale, orderId, order, session.id);
  revalidateOrder(locale, orderId);
  return {};
}

export async function respondToSubstitutionAction(
  locale: string,
  orderId: string,
  requestId: string,
  accept: boolean,
  selectedProductId?: string
): Promise<ActionResult> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "customer") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const order = await loadOrder(orderId);
  if (!order) return { error: errorMessage("orderNotFound", locale) };
  if (order.customer_id !== session.id) {
    return { error: errorMessage("notAuthorized", locale) };
  }
  if (!canEditOrderItems(order.status)) {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const admin = createAdminClient();
  const { data: request } = await admin
    .from("order_change_requests")
    .select("id, status, proposed_items")
    .eq("id", requestId)
    .eq("order_id", orderId)
    .maybeSingle();
  if (!request || (request as { status: string }).status !== "pending") {
    return {
      error:
        locale === "ar"
          ? "اقتراح البديل غير متاح."
          : "This substitute is no longer available.",
    };
  }

  const proposed = ((request as { proposed_items?: Record<string, unknown> })
    .proposed_items ?? {}) as Record<string, unknown>;

  await admin
    .from("order_change_requests")
    .update({
      status: accept ? "accepted" : "rejected",
      customer_response: accept ? "accepted" : "rejected",
    } as never)
    .eq("id", requestId);

  if (!accept) {
    await insertMessage({
      orderId,
      senderUserId: session.id,
      senderRole: "customer",
      kind: "substitution_rejected",
      body:
        locale === "ar" ? "رفض العميل البديل المقترح." : "Customer declined the substitute.",
      payload: proposed,
    });
    const { data: pending } = await admin
      .from("order_change_requests")
      .select("id")
      .eq("order_id", orderId)
      .eq("status", "pending");
    const stillPending = (pending ?? []).length > 0;
    const totals = await recalcTotals(orderId);
    await setCustomerActionRequired(orderId, stillPending || totals.belowMin);
    revalidateOrder(locale, orderId);
    return {
      belowMinOrder: totals.belowMin,
      minOrderSar: totals.minOrder,
      subtotalSar: totals.subtotal,
      totalSar: totals.total,
    };
  }

  const originalItemId = String(proposed.original_item_id ?? "");
  const remainingQty = Math.max(0, Number(proposed.remaining_qty ?? 0));
  const optionList = Array.isArray(proposed.options) ? proposed.options : [];
  const selected =
    optionList.find((entry) => {
      const option = entry as Record<string, unknown>;
      return String(option.product_id ?? "") === selectedProductId;
    }) ?? (optionList[0] as Record<string, unknown> | undefined);

  const substituteProductId = String(
    selectedProductId ||
      selected?.product_id ||
      proposed.substitute_product_id ||
      ""
  );
  const substituteQty = Math.max(
    1,
    Number(selected?.qty ?? proposed.substitute_qty ?? 1)
  );
  let substituteName = String(
    selected?.name ?? proposed.substitute_name ?? "Product"
  );
  const substituteUnitPrice = Number(
    selected?.unit_price ?? proposed.substitute_unit_price ?? 0
  );

  const { data: original } = await admin
    .from("order_items")
    .select("id, quantity, unit_price_sar, merchant_product_id, product_name")
    .eq("id", originalItemId)
    .eq("order_id", orderId)
    .maybeSingle();

  if (original) {
    const line = original as {
      quantity: number;
      unit_price_sar: number;
      merchant_product_id: string;
      product_name: string;
    };
    const released = Math.max(0, line.quantity - remainingQty);
    if (remainingQty <= 0) {
      await admin.from("order_items").delete().eq("id", originalItemId);
    } else {
      await admin
        .from("order_items")
        .update({
          quantity: remainingQty,
          picked_qty: remainingQty,
          line_total_sar: remainingQty * Number(line.unit_price_sar),
        } as never)
        .eq("id", originalItemId);
    }
    if (released > 0) {
      const { data: origProduct } = await admin
        .from("merchant_products")
        .select("stock_qty")
        .eq("id", line.merchant_product_id)
        .maybeSingle();
      if (origProduct) {
        const stock =
          Number((origProduct as { stock_qty: number }).stock_qty ?? 0) + released;
        await admin
          .from("merchant_products")
          .update({ stock_qty: stock, is_available: stock > 0 } as never)
          .eq("id", line.merchant_product_id);
      }
    }
  }

  const { data: subProduct } = await admin
    .from("merchant_products")
    .select("id, stock_qty, price_sar, name_ar, name_en")
    .eq("id", substituteProductId)
    .maybeSingle();
  if (!subProduct || Number((subProduct as { stock_qty: number }).stock_qty) < substituteQty) {
    return { error: errorMessage("productUnavailable", locale) };
  }
  if (!selected?.name) {
    const named = subProduct as { name_ar?: string | null; name_en?: string | null };
    substituteName =
      locale === "ar"
        ? named.name_ar || named.name_en || substituteName
        : named.name_en || named.name_ar || substituteName;
  }

  const unitPrice = Number(
    (subProduct as { price_sar?: number }).price_sar ?? substituteUnitPrice
  );
  await admin.from("order_items").insert({
    order_id: orderId,
    merchant_product_id: substituteProductId,
    product_name: substituteName,
    unit_price_sar: unitPrice,
    quantity: substituteQty,
    line_total_sar: unitPrice * substituteQty,
    picked_qty: substituteQty,
    merchant_suggested: true,
  } as never);

  const nextStock =
    Number((subProduct as { stock_qty: number }).stock_qty) - substituteQty;
  await admin
    .from("merchant_products")
    .update({
      stock_qty: nextStock,
      is_available: nextStock > 0,
    } as never)
    .eq("id", substituteProductId);

  const totals = await recalcTotals(orderId);
  await insertMessage({
    orderId,
    senderUserId: session.id,
    senderRole: "customer",
    kind: "substitution_accepted",
    body:
      locale === "ar"
        ? `تم قبول البديل: ${substituteName} × ${substituteQty}`
        : `Substitute accepted: ${substituteName} × ${substituteQty}`,
    payload: proposed,
  });
  await maybeAnnounceMinOrder(locale, order, session.id, "customer", totals);
  await syncCustomerActionAfterQtyResponses(orderId);

  revalidateOrder(locale, orderId);
  return {
    belowMinOrder: totals.belowMin,
    minOrderSar: totals.minOrder,
    subtotalSar: totals.subtotal,
    totalSar: totals.total,
  };
}

export async function confirmOrderAfterUpdatesAction(
  locale: string,
  orderId: string
): Promise<ActionResult> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "customer") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const order = await loadOrder(orderId);
  if (!order) return { error: errorMessage("orderNotFound", locale) };
  if (order.customer_id !== session.id) {
    return { error: errorMessage("notAuthorized", locale) };
  }
  if (!canEditOrderItems(order.status)) {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const admin = createAdminClient();
  const { data: pending } = await admin
    .from("order_change_requests")
    .select("id")
    .eq("order_id", orderId)
    .eq("status", "pending");
  if ((pending ?? []).length > 0) {
    return {
      error:
        locale === "ar"
          ? "يرجى الرد على كل تحديثات المتجر أولاً."
          : "Please reply to all store updates first.",
    };
  }

  const totals = await recalcTotals(orderId);
  if (totals.belowMin) {
    return {
      error:
        locale === "ar"
          ? `الطلب أقل من الحد الأدنى (${totals.minOrder} ر.س). أضف منتجات للمتابعة.`
          : `Order is below the minimum (${totals.minOrder} SAR). Add products to continue.`,
      belowMinOrder: true,
      minOrderSar: totals.minOrder,
      subtotalSar: totals.subtotal,
      totalSar: totals.total,
    };
  }

  await setCustomerActionRequired(orderId, false);
  await insertMessage({
    orderId,
    senderUserId: session.id,
    senderRole: "customer",
    kind: "text",
    body:
      locale === "ar"
        ? "أكّد العميل الطلب بعد تحديثات المتجر."
        : "Customer confirmed the order after store updates.",
    payload: { orderConfirmedAfterUpdates: true },
  });

  const { data: merchant } = await admin
    .from("merchants")
    .select("owner_user_id")
    .eq("id", order.merchant_id)
    .maybeSingle();
  const ownerId = (merchant as { owner_user_id?: string } | null)?.owner_user_id;
  if (ownerId) {
    await notifyUser(
      ownerId,
      locale === "ar" ? "تأكيد الطلب" : "Order confirmed",
      locale === "ar"
        ? `أكّد العميل الطلب ${order.order_number} بعد التحديثات.`
        : `Customer confirmed order ${order.order_number} after the updates.`,
      orderId
    );
  }

  revalidateOrder(locale, orderId);
  return {
    belowMinOrder: false,
    minOrderSar: totals.minOrder,
    subtotalSar: totals.subtotal,
    totalSar: totals.total,
  };
}

export async function addProductToOrderAction(
  locale: string,
  orderId: string,
  productId: string,
  quantity: number
): Promise<ActionResult> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };

  const order = await loadOrder(orderId);
  if (!order) return { error: errorMessage("orderNotFound", locale) };
  const party = await assertParticipant(session.id, session.role, order);
  if (!party) return { error: errorMessage("notAuthorized", locale) };
  if (!canEditOrderItems(order.status)) {
    return {
      error:
        locale === "ar"
          ? "لا يمكن إضافة منتجات في هذه الحالة."
          : "Products can no longer be added to this order.",
    };
  }

  const qty = Math.max(1, Math.floor(quantity));
  const admin = createAdminClient();
  const { data: product } = await admin
    .from("merchant_products")
    .select("id, name_ar, name_en, price_sar, stock_qty, is_available, merchant_id")
    .eq("id", productId)
    .eq("merchant_id", order.merchant_id)
    .maybeSingle();

  if (!product || !(product as { is_available?: boolean }).is_available) {
    return { error: errorMessage("productUnavailable", locale) };
  }
  const p = product as {
    name_ar: string | null;
    name_en: string | null;
    price_sar: number;
    stock_qty: number;
  };
  if (Number(p.stock_qty) < qty) {
    return { error: errorMessage("productUnavailable", locale) };
  }

  const name =
    locale === "ar"
      ? p.name_ar || p.name_en || "Product"
      : p.name_en || p.name_ar || "Product";
  const unitPrice = Number(p.price_sar);

  const { data: existing } = await admin
    .from("order_items")
    .select("id, quantity")
    .eq("order_id", orderId)
    .eq("merchant_product_id", productId)
    .maybeSingle();

  if (existing) {
    const nextQty = Number((existing as { quantity: number }).quantity) + qty;
    await admin
      .from("order_items")
      .update({
        quantity: nextQty,
        unit_price_sar: unitPrice,
        line_total_sar: nextQty * unitPrice,
      } as never)
      .eq("id", (existing as { id: string }).id);
  } else {
    await admin.from("order_items").insert({
      order_id: orderId,
      merchant_product_id: productId,
      product_name: name,
      unit_price_sar: unitPrice,
      quantity: qty,
      line_total_sar: unitPrice * qty,
    } as never);
  }

  const nextStock = Number(p.stock_qty) - qty;
  await admin
    .from("merchant_products")
    .update({
      stock_qty: nextStock,
      is_available: nextStock > 0,
    } as never)
    .eq("id", productId);

  const totals = await recalcTotals(orderId);
  await insertMessage({
    orderId,
    senderUserId: session.id,
    senderRole: party,
    kind: "item_added",
    body:
      locale === "ar"
        ? `أُضيف ${name} × ${qty}`
        : `Added ${name} × ${qty}`,
    payload: { productName: name, quantity: qty },
  });
  await maybeAnnounceMinOrder(locale, order, session.id, party, totals);

  const { data: pending } = await admin
    .from("order_change_requests")
    .select("id")
    .eq("order_id", orderId)
    .eq("status", "pending");
  await setCustomerActionRequired(
    orderId,
    (pending ?? []).length > 0 || totals.belowMin
  );

  revalidateOrder(locale, orderId);
  return {
    belowMinOrder: totals.belowMin,
    minOrderSar: totals.minOrder,
    subtotalSar: totals.subtotal,
    totalSar: totals.total,
  };
}

export async function updateOrderItemQuantityAction(
  locale: string,
  orderId: string,
  itemId: string,
  quantity: number
): Promise<ActionResult> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };

  const order = await loadOrder(orderId);
  if (!order) return { error: errorMessage("orderNotFound", locale) };
  const party = await assertParticipant(session.id, session.role, order);
  if (!party) return { error: errorMessage("notAuthorized", locale) };
  if (!canEditOrderItems(order.status)) {
    return {
      error:
        locale === "ar"
          ? "لا يمكن تعديل الكمية في هذه الحالة."
          : "Quantity can no longer be changed.",
    };
  }

  const nextQty = Math.max(0, Math.floor(quantity));
  const admin = createAdminClient();
  const { data: item } = await admin
    .from("order_items")
    .select("id, product_name, quantity, unit_price_sar, merchant_product_id")
    .eq("id", itemId)
    .eq("order_id", orderId)
    .maybeSingle();
  if (!item) return { error: errorMessage("orderNotFound", locale) };

  const line = item as {
    product_name: string;
    quantity: number;
    unit_price_sar: number;
    merchant_product_id: string;
  };
  const delta = nextQty - line.quantity;
  if (delta === 0) return {};

  if (delta > 0) {
    const { data: product } = await admin
      .from("merchant_products")
      .select("stock_qty, is_available")
      .eq("id", line.merchant_product_id)
      .maybeSingle();
    if (
      !product ||
      !(product as { is_available?: boolean }).is_available ||
      Number((product as { stock_qty: number }).stock_qty) < delta
    ) {
      return { error: errorMessage("productUnavailable", locale) };
    }
    const stock = Number((product as { stock_qty: number }).stock_qty) - delta;
    await admin
      .from("merchant_products")
      .update({ stock_qty: stock, is_available: stock > 0 } as never)
      .eq("id", line.merchant_product_id);
  } else {
    const { data: product } = await admin
      .from("merchant_products")
      .select("stock_qty")
      .eq("id", line.merchant_product_id)
      .maybeSingle();
    if (product) {
      const stock =
        Number((product as { stock_qty: number }).stock_qty ?? 0) - delta;
      await admin
        .from("merchant_products")
        .update({ stock_qty: stock, is_available: stock > 0 } as never)
        .eq("id", line.merchant_product_id);
    }
  }

  if (nextQty === 0) {
    await admin.from("order_items").delete().eq("id", itemId);
    await insertMessage({
      orderId,
      senderUserId: session.id,
      senderRole: party,
      kind: "item_removed",
      body:
        locale === "ar"
          ? `أُزيل ${line.product_name}`
          : `Removed ${line.product_name}`,
      payload: { productName: line.product_name },
    });
  } else {
    await admin
      .from("order_items")
      .update({
        quantity: nextQty,
        line_total_sar: nextQty * Number(line.unit_price_sar),
      } as never)
      .eq("id", itemId);
    await insertMessage({
      orderId,
      senderUserId: session.id,
      senderRole: party,
      kind: "item_updated",
      body:
        locale === "ar"
          ? `الكمية الجديدة لـ ${line.product_name}: ${nextQty}`
          : `${line.product_name} quantity is now ${nextQty}`,
      payload: { productName: line.product_name, quantity: nextQty },
    });
  }

  const totals = await recalcTotals(orderId);
  await maybeAnnounceMinOrder(locale, order, session.id, party, totals);
  const { data: pending } = await admin
    .from("order_change_requests")
    .select("id")
    .eq("order_id", orderId)
    .eq("status", "pending");
  await setCustomerActionRequired(
    orderId,
    (pending ?? []).length > 0 || totals.belowMin
  );

  revalidateOrder(locale, orderId);
  return {
    belowMinOrder: totals.belowMin,
    minOrderSar: totals.minOrder,
    subtotalSar: totals.subtotal,
    totalSar: totals.total,
  };
}

/** Apply cart lines to an in-progress order (continue-shopping flow). */
export async function applyCartToOrderAction(
  locale: string,
  orderId: string,
  items: Array<{ productId: string; quantity: number }>
): Promise<ActionResult> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "customer") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const order = await loadOrder(orderId);
  if (!order) return { error: errorMessage("orderNotFound", locale) };
  if (order.customer_id !== session.id) {
    return { error: errorMessage("notAuthorized", locale) };
  }
  if (!canEditOrderItems(order.status)) {
    return {
      error:
        locale === "ar"
          ? "لا يمكن تحديث هذا الطلب في حالته الحالية."
          : "This order can no longer be updated.",
    };
  }

  const cartByProduct = new Map<string, number>();
  for (const item of items) {
    const qty = Math.max(0, Math.floor(item.quantity));
    if (qty <= 0) continue;
    cartByProduct.set(
      item.productId,
      (cartByProduct.get(item.productId) ?? 0) + qty
    );
  }

  const admin = createAdminClient();
  const { data: orderItems } = await admin
    .from("order_items")
    .select("id, merchant_product_id, quantity")
    .eq("order_id", orderId);

  const orderByProduct = new Map<
    string,
    { id: string; quantity: number }
  >();
  for (const row of (orderItems ?? []) as Array<{
    id: string;
    merchant_product_id: string;
    quantity: number;
  }>) {
    orderByProduct.set(row.merchant_product_id, {
      id: row.id,
      quantity: Number(row.quantity),
    });
  }

  for (const [productId, qty] of cartByProduct) {
    const existing = orderByProduct.get(productId);
    if (existing) {
      if (existing.quantity !== qty) {
        const result = await updateOrderItemQuantityAction(
          locale,
          orderId,
          existing.id,
          qty
        );
        if (result.error) return result;
      }
      orderByProduct.delete(productId);
      continue;
    }

    const result = await addProductToOrderAction(
      locale,
      orderId,
      productId,
      qty
    );
    if (result.error) return result;
  }

  for (const [, existing] of orderByProduct) {
    const result = await updateOrderItemQuantityAction(
      locale,
      orderId,
      existing.id,
      0
    );
    if (result.error) return result;
  }

  const totals = await recalcTotals(orderId);
  const { data: merchant } = await admin
    .from("merchants")
    .select("owner_user_id")
    .eq("id", order.merchant_id)
    .maybeSingle();
  const ownerId = (merchant as { owner_user_id?: string } | null)?.owner_user_id;
  if (ownerId) {
    await notifyUser(
      ownerId,
      locale === "ar" ? "تحديث على الطلب" : "Order updated",
      locale === "ar"
        ? `أضاف العميل منتجات إلى الطلب ${order.order_number}. راجع المنتجات الجديدة في تجهيز المنتجات.`
        : `The customer added products to order ${order.order_number}. Pick the new items in Pick items.`,
      orderId
    );
  }

  revalidateOrder(locale, orderId);
  return {
    belowMinOrder: totals.belowMin,
    minOrderSar: totals.minOrder,
    subtotalSar: totals.subtotal,
    totalSar: totals.total,
  };
}

export async function respondToQtyRevisionAction(
  locale: string,
  orderId: string,
  requestId: string,
  decision: "yes" | "no" | "remove" | "alternatives",
  selectedItems: Array<{ productId: string; qty: number }> = []
): Promise<ActionResult> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "customer") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const order = await loadOrder(orderId);
  if (!order) return { error: errorMessage("orderNotFound", locale) };
  if (order.customer_id !== session.id) {
    return { error: errorMessage("notAuthorized", locale) };
  }
  if (!canEditOrderItems(order.status)) {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const admin = createAdminClient();
  const { data: request } = await admin
    .from("order_change_requests")
    .select("id, status, proposed_items")
    .eq("id", requestId)
    .eq("order_id", orderId)
    .maybeSingle();
  if (!request || (request as { status: string }).status !== "pending") {
    return {
      error:
        locale === "ar"
          ? "هذا التحديث لم يعد متاحاً."
          : "This update is no longer available.",
    };
  }

  const proposed = ((request as { proposed_items?: Record<string, unknown> })
    .proposed_items ?? {}) as Record<string, unknown>;
  const originalItemId = String(proposed.original_item_id ?? "");
  const remainingQty = Math.max(0, Number(proposed.remaining_qty ?? 0));
  const originalName = String(proposed.original_name ?? "");
  const originalQty = Number(proposed.original_qty ?? 0);

  if (decision === "remove") {
    await admin
      .from("order_change_requests")
      .update({
        status: "accepted",
        customer_response: "removed_item",
      } as never)
      .eq("id", requestId);

    const { data: original } = await admin
      .from("order_items")
      .select("id, quantity, merchant_product_id, product_name")
      .eq("id", originalItemId)
      .eq("order_id", orderId)
      .maybeSingle();

    if (original) {
      const line = original as {
        quantity: number;
        merchant_product_id: string;
        product_name: string;
      };
      await admin.from("order_items").delete().eq("id", originalItemId);
      const { data: origProduct } = await admin
        .from("merchant_products")
        .select("stock_qty")
        .eq("id", line.merchant_product_id)
        .maybeSingle();
      if (origProduct) {
        const stock =
          Number((origProduct as { stock_qty: number }).stock_qty ?? 0) +
          line.quantity;
        await admin
          .from("merchant_products")
          .update({ stock_qty: stock, is_available: stock > 0 } as never)
          .eq("id", line.merchant_product_id);
      }
      await insertMessage({
        orderId,
        senderUserId: session.id,
        senderRole: "customer",
        kind: "item_removed",
        body:
          locale === "ar"
            ? `أُزيل ${line.product_name} من الطلب.`
            : `Removed ${line.product_name} from the order.`,
        payload: { productName: line.product_name },
      });
      await notifyMerchantQtyDecision(
        locale,
        order,
        line.product_name,
        "removed_item",
        0,
        line.quantity
      );
    } else {
      await notifyMerchantQtyDecision(
        locale,
        order,
        originalName,
        "removed_item",
        0,
        originalQty
      );
    }

    const totals = await recalcTotals(orderId);
    await maybeAnnounceMinOrder(locale, order, session.id, "customer", totals);
    await syncCustomerActionAfterQtyResponses(orderId);
    revalidateOrder(locale, orderId);
    return {
      belowMinOrder: totals.belowMin,
      minOrderSar: totals.minOrder,
      subtotalSar: totals.subtotal,
      totalSar: totals.total,
    };
  }

  if (decision === "no") {
    await admin
      .from("order_change_requests")
      .update({
        status: "rejected",
        customer_response: "declined_revised_qty",
      } as never)
      .eq("id", requestId);
    await insertMessage({
      orderId,
      senderUserId: session.id,
      senderRole: "customer",
      kind: "substitution_rejected",
      body:
        locale === "ar"
          ? "العميل رفض الكمية المعدّلة."
          : "Customer declined the revised quantity.",
      payload: proposed,
    });
    const totals = await recalcTotals(orderId);
    await syncCustomerActionAfterQtyResponses(orderId);
    revalidateOrder(locale, orderId);
    return {
      belowMinOrder: totals.belowMin,
      minOrderSar: totals.minOrder,
      subtotalSar: totals.subtotal,
      totalSar: totals.total,
    };
  }

  const chosen = selectedItems
    .map((item) => ({
      productId: item.productId,
      qty: Math.max(1, Math.floor(Number(item.qty) || 1)),
    }))
    .filter((item) => item.productId);

  if (decision === "alternatives" && chosen.length === 0) {
    return {
      error:
        locale === "ar"
          ? "اختر بديلاً واحداً على الأقل."
          : "Choose at least one alternative.",
    };
  }

  await admin
    .from("order_change_requests")
    .update({
      status: "accepted",
      customer_response:
        decision === "alternatives" ? "chose_alternatives" : "accepted_revised_qty",
    } as never)
    .eq("id", requestId);

  const { data: original } = await admin
    .from("order_items")
    .select("id, quantity, unit_price_sar, merchant_product_id, product_name")
    .eq("id", originalItemId)
    .eq("order_id", orderId)
    .maybeSingle();

  if (original) {
    const line = original as {
      quantity: number;
      unit_price_sar: number;
      merchant_product_id: string;
      product_name: string;
    };
    const released = Math.max(0, line.quantity - remainingQty);
    if (remainingQty <= 0) {
      await admin.from("order_items").delete().eq("id", originalItemId);
    } else {
      await admin
        .from("order_items")
        .update({
          quantity: remainingQty,
          picked_qty: remainingQty,
          line_total_sar: remainingQty * Number(line.unit_price_sar),
        } as never)
        .eq("id", originalItemId);
    }
    if (released > 0) {
      const { data: origProduct } = await admin
        .from("merchant_products")
        .select("stock_qty")
        .eq("id", line.merchant_product_id)
        .maybeSingle();
      if (origProduct) {
        const stock =
          Number((origProduct as { stock_qty: number }).stock_qty ?? 0) + released;
        await admin
          .from("merchant_products")
          .update({ stock_qty: stock, is_available: stock > 0 } as never)
          .eq("id", line.merchant_product_id);
      }
    }
  }

  const chosenNames: string[] = [];
  if (decision === "alternatives") {
    const qtyByProduct = new Map<string, number>();
    for (const item of chosen) {
      qtyByProduct.set(
        item.productId,
        (qtyByProduct.get(item.productId) ?? 0) + item.qty
      );
    }
    for (const [productId, qty] of qtyByProduct) {
      const { data: product } = await admin
        .from("merchant_products")
        .select("id, stock_qty, price_sar, name_ar, name_en, is_available")
        .eq("id", productId)
        .maybeSingle();
      if (
        !product ||
        !(product as { is_available?: boolean }).is_available ||
        Number((product as { stock_qty: number }).stock_qty) < qty
      ) {
        return { error: errorMessage("productUnavailable", locale) };
      }
      const p = product as {
        name_ar: string | null;
        name_en: string | null;
        price_sar: number;
        stock_qty: number;
      };
      const name =
        locale === "ar"
          ? p.name_ar || p.name_en || "Product"
          : p.name_en || p.name_ar || "Product";
      const unitPrice = Number(p.price_sar);
      await admin.from("order_items").insert({
        order_id: orderId,
        merchant_product_id: productId,
        product_name: name,
        unit_price_sar: unitPrice,
        quantity: qty,
        line_total_sar: unitPrice * qty,
        picked_qty: qty,
        merchant_suggested: true,
      } as never);
      const nextStock = Number(p.stock_qty) - qty;
      await admin
        .from("merchant_products")
        .update({
          stock_qty: nextStock,
          is_available: nextStock > 0,
        } as never)
        .eq("id", productId);
      chosenNames.push(`${name} × ${qty}`);
    }
  }

  const totals = await recalcTotals(orderId);
  await insertMessage({
    orderId,
    senderUserId: session.id,
    senderRole: "customer",
    kind: "substitution_accepted",
    body:
      decision === "alternatives"
        ? locale === "ar"
          ? `تم تحديث الطلب: ${originalName} × ${remainingQty} مع بدائل (${chosenNames.join(", ")}).`
          : `Order updated: ${originalName} × ${remainingQty} plus alternatives (${chosenNames.join(", ")}).`
        : remainingQty <= 0
          ? locale === "ar"
            ? `أُزيل ${originalName} من الطلب.`
            : `Removed ${originalName} from the order.`
          : locale === "ar"
            ? `وافق العميل على الكمية المعدّلة لـ ${originalName}: ${remainingQty} بدل ${originalQty}.`
            : `Customer accepted revised qty for ${originalName}: ${remainingQty} of ${originalQty}.`,
    payload: proposed,
  });
  if (decision === "yes") {
    await notifyMerchantQtyDecision(
      locale,
      order,
      originalName,
      "accepted_revised_qty",
      remainingQty,
      originalQty
    );
  }
  await maybeAnnounceMinOrder(locale, order, session.id, "customer", totals);
  await syncCustomerActionAfterQtyResponses(orderId);

  revalidateOrder(locale, orderId);
  return {
    belowMinOrder: totals.belowMin,
    minOrderSar: totals.minOrder,
    subtotalSar: totals.subtotal,
    totalSar: totals.total,
  };
}

export async function getOrderCollaborationAction(
  locale: string,
  orderId: string
) {
  const { getOrderCollaboration } = await import(
    "@/server/queries/order-collaboration"
  );
  const data = await getOrderCollaboration(orderId, locale);
  if (!data) return { error: errorMessage("orderNotFound", locale) };
  return { data };
}
