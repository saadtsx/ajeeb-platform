import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth/get-session";
import type { OrderProductCartMeta } from "@/lib/cart/order-sync";
import type {
  CollaborationCatalogProduct,
  CustomerQtyDecision,
  OrderCollaborationItem,
  OrderMessage,
  OrderMessageKind,
  PendingSubstitution,
  ResolvedQtyRevision,
} from "@/lib/orders/collaboration";

function mapMessage(row: Record<string, unknown>): OrderMessage {
  return {
    id: row.id as string,
    orderId: row.order_id as string,
    senderRole: row.sender_role as "customer" | "merchant",
    kind: row.kind as OrderMessageKind,
    body: row.body as string,
    payload: (row.payload as Record<string, unknown>) ?? {},
    createdAt: row.created_at as string,
  };
}

function mapItem(row: Record<string, unknown>): OrderCollaborationItem {
  const quantity = Number(row.quantity);
  const picked = Number(row.picked_qty ?? 0);
  return {
    id: row.id as string,
    merchantProductId: row.merchant_product_id as string,
    productName: row.product_name as string,
    unitPriceSar: Number(row.unit_price_sar),
    quantity,
    pickedQty: Math.min(Math.max(picked, 0), quantity),
    lineTotalSar: Number(row.line_total_sar),
    merchantSuggested: Boolean(row.merchant_suggested),
  };
}

function mapSubstitution(row: Record<string, unknown>): PendingSubstitution | null {
  const proposed = (row.proposed_items as Record<string, unknown> | null) ?? {};
  const originalItemId = String(proposed.original_item_id ?? "");
  if (!originalItemId) return null;

  const rawOptions = Array.isArray(proposed.options) ? proposed.options : [];
  const options = rawOptions
    .map((entry) => {
      const option = entry as Record<string, unknown>;
      const productId = String(option.product_id ?? option.productId ?? "");
      if (!productId) return null;
      return {
        productId,
        name: String(option.name ?? "Product"),
        qty: Math.max(1, Number(option.qty ?? 1)),
        unitPrice: Number(option.unit_price ?? option.unitPrice ?? 0),
        description:
          typeof option.description === "string" && option.description.trim()
            ? option.description.trim()
            : null,
        imageUrl:
          typeof option.image_url === "string"
            ? option.image_url
            : typeof option.imageUrl === "string"
              ? option.imageUrl
              : null,
      };
    })
    .filter((option): option is NonNullable<typeof option> => option != null);

  if (options.length === 0) {
    const substituteProductId = String(proposed.substitute_product_id ?? "");
    if (substituteProductId) {
      options.push({
        productId: substituteProductId,
        name: String(proposed.substitute_name ?? "Product"),
        qty: Math.max(1, Number(proposed.substitute_qty ?? 1)),
        unitPrice: Number(proposed.substitute_unit_price ?? 0),
        description: null,
        imageUrl: null,
      });
    }
  }

  return {
    id: row.id as string,
    message: (row.message as string) ?? "",
    originalItemId,
    originalName: String(proposed.original_name ?? ""),
    originalQty: Number(proposed.original_qty ?? 0),
    remainingQty: Number(proposed.remaining_qty ?? 0),
    options,
    kind:
      proposed.kind === "qty_revision" || options.length === 0
        ? "qty_revision"
        : "substitution",
  };
}

function mapResolvedQtyRevision(
  row: Record<string, unknown>
): ResolvedQtyRevision | null {
  const response = String(row.customer_response ?? "");
  if (response !== "accepted_revised_qty" && response !== "removed_item") {
    return null;
  }
  const proposed = (row.proposed_items as Record<string, unknown> | null) ?? {};
  const originalItemId = String(proposed.original_item_id ?? "");
  if (!originalItemId) return null;

  return {
    id: row.id as string,
    originalItemId,
    originalName: String(proposed.original_name ?? ""),
    originalQty: Number(proposed.original_qty ?? 0),
    remainingQty: Number(proposed.remaining_qty ?? 0),
    customerResponse: response as CustomerQtyDecision,
  };
}

function latestResolvedByItem(
  rows: ResolvedQtyRevision[]
): ResolvedQtyRevision[] {
  const byItem = new Map<string, ResolvedQtyRevision>();
  for (const row of rows) {
    byItem.set(row.originalItemId, row);
  }
  return [...byItem.values()];
}

export type OrderCollaborationSnapshot = {
  orderId: string;
  merchantId: string;
  merchantName: string;
  merchantDeliveryFeeSar: number;
  freeDeliveryThresholdSar: number;
  status: string;
  customerActionRequired: boolean;
  belowMinOrder: boolean;
  minOrderSar: number;
  subtotalSar: number;
  deliveryFeeSar: number;
  totalSar: number;
  items: OrderCollaborationItem[];
  messages: OrderMessage[];
  pendingSubstitutions: PendingSubstitution[];
  draftSubstitutions: PendingSubstitution[];
  resolvedQtyRevisions: ResolvedQtyRevision[];
  catalog: CollaborationCatalogProduct[];
  productCartMetaById: Record<string, OrderProductCartMeta>;
};

export async function getOrderCollaboration(
  orderId: string,
  locale: string
): Promise<OrderCollaborationSnapshot | null> {
  const session = await getSessionUser();
  if (!session) return null;

  const supabase = await createClient();
  const { data: order, error } = await supabase
    .from("orders")
    .select(
      "id, merchant_id, customer_id, status, customer_action_required, below_min_order, subtotal_sar, delivery_fee_sar, total_sar"
    )
    .eq("id", orderId)
    .maybeSingle();

  if (error || !order) return null;

  const o = order as {
    id: string;
    merchant_id: string;
    customer_id: string;
    status: string;
    customer_action_required?: boolean;
    below_min_order?: boolean;
    subtotal_sar: number | string;
    delivery_fee_sar: number | string;
    total_sar: number | string;
  };

  const { data: merchant } = await supabase
    .from("merchants")
    .select(
      "min_order_sar, delivery_fee_sar, free_delivery_threshold_sar, business_name, business_name_ar, owner_user_id"
    )
    .eq("id", o.merchant_id)
    .maybeSingle();

  const merchantRow = merchant as {
    min_order_sar?: number;
    delivery_fee_sar?: number;
    free_delivery_threshold_sar?: number;
    business_name?: string | null;
    business_name_ar?: string | null;
  } | null;
  const minOrderSar = Number(merchantRow?.min_order_sar ?? 0);
  const merchantDeliveryFeeSar = Number(merchantRow?.delivery_fee_sar ?? 0);
  const freeDeliveryThresholdSar = Number(
    merchantRow?.free_delivery_threshold_sar ?? 0
  );

  const { data: items } = await supabase
    .from("order_items")
    .select(
      "id, merchant_product_id, product_name, unit_price_sar, quantity, picked_qty, line_total_sar, merchant_suggested"
    )
    .eq("order_id", orderId)
    .order("created_at", { ascending: true });

  const { data: messages } = await supabase
    .from("order_messages")
    .select("id, order_id, sender_role, kind, body, payload, created_at")
    .eq("order_id", orderId)
    .order("created_at", { ascending: true });

  const { data: changes } = await supabase
    .from("order_change_requests")
    .select("id, message, proposed_items, status")
    .eq("order_id", orderId)
    .eq("status", "pending")
    .order("created_at", { ascending: true });

  const { data: drafts } = await supabase
    .from("order_change_requests")
    .select("id, message, proposed_items, status")
    .eq("order_id", orderId)
    .eq("status", "draft")
    .order("created_at", { ascending: true });

  const { data: resolvedChanges } = await supabase
    .from("order_change_requests")
    .select("id, proposed_items, customer_response, status, created_at")
    .eq("order_id", orderId)
    .eq("status", "accepted")
    .in("customer_response", ["accepted_revised_qty", "removed_item"])
    .order("created_at", { ascending: true });

  const { data: products } = await supabase
    .from("merchant_products")
    .select("id, name_ar, name_en, price_sar, stock_qty, is_available, image_url")
    .eq("merchant_id", o.merchant_id)
    .eq("is_available", true)
    .gt("stock_qty", 0)
    .order("name_en")
    .limit(60);

  const mappedItems = ((items ?? []) as Array<Record<string, unknown>>).map(
    mapItem
  );
  const orderProductIds = [
    ...new Set(mappedItems.map((item) => item.merchantProductId)),
  ];
  const productCartMetaById: Record<string, OrderProductCartMeta> = {};
  if (orderProductIds.length > 0) {
    const { data: orderProducts } = await supabase
      .from("merchant_products")
      .select("id, name_ar, name_en, unit, image_url")
      .in("id", orderProductIds);
    for (const row of (orderProducts ?? []) as Array<{
      id: string;
      name_ar: string | null;
      name_en: string | null;
      unit: string | null;
      image_url: string | null;
    }>) {
      productCartMetaById[row.id] = {
        nameAr: row.name_ar || row.name_en || "Product",
        nameEn: row.name_en || row.name_ar || "Product",
        unit: row.unit ?? "",
        imageUrl: row.image_url ?? undefined,
      };
    }
  }

  const ar = locale === "ar";
  const merchantName = ar
    ? merchantRow?.business_name_ar ||
      merchantRow?.business_name ||
      "Store"
    : merchantRow?.business_name ||
      merchantRow?.business_name_ar ||
      "Store";
  const catalog: CollaborationCatalogProduct[] = (
    (products ?? []) as Array<{
      id: string;
      name_ar: string | null;
      name_en: string | null;
      price_sar: number | string;
      stock_qty: number | null;
    }>
  ).map((p) => ({
    id: p.id,
    name: ar
      ? p.name_ar || p.name_en || "Product"
      : p.name_en || p.name_ar || "Product",
    priceSar: Number(p.price_sar),
    stockQty: Number(p.stock_qty ?? 0),
    imageUrl: (p as { image_url?: string | null }).image_url ?? null,
  }));

  return {
    orderId: o.id,
    merchantId: o.merchant_id,
    merchantName,
    merchantDeliveryFeeSar,
    freeDeliveryThresholdSar,
    status: o.status,
    customerActionRequired: Boolean(o.customer_action_required),
    belowMinOrder: Boolean(o.below_min_order),
    minOrderSar,
    subtotalSar: Number(o.subtotal_sar),
    deliveryFeeSar: Number(o.delivery_fee_sar),
    totalSar: Number(o.total_sar),
    items: mappedItems,
    productCartMetaById,
    messages: ((messages ?? []) as Array<Record<string, unknown>>).map(mapMessage),
    pendingSubstitutions: await hydrateSubstitutionDetails(
      supabase,
      locale,
      ((changes ?? []) as Array<Record<string, unknown>>)
        .map(mapSubstitution)
        .filter((row): row is PendingSubstitution => row != null)
    ),
    draftSubstitutions: await hydrateSubstitutionDetails(
      supabase,
      locale,
      ((drafts ?? []) as Array<Record<string, unknown>>)
        .map(mapSubstitution)
        .filter((row): row is PendingSubstitution => row != null)
    ),
    resolvedQtyRevisions: latestResolvedByItem(
      ((resolvedChanges ?? []) as Array<Record<string, unknown>>)
        .map(mapResolvedQtyRevision)
        .filter((row): row is ResolvedQtyRevision => row != null)
    ),
    catalog,
  };
}

async function hydrateSubstitutionDetails(
  supabase: Awaited<ReturnType<typeof createClient>>,
  locale: string,
  pending: PendingSubstitution[]
): Promise<PendingSubstitution[]> {
  const ids = [
    ...new Set(pending.flatMap((row) => row.options.map((option) => option.productId))),
  ];
  if (ids.length === 0) return pending;

  const { data } = await supabase
    .from("merchant_products")
    .select(
      "id, description, image_url, stock_qty, product_master(description_ar, description_en)"
    )
    .in("id", ids);

  const byId = new Map<
    string,
    { description: string | null; imageUrl: string | null; stockQty: number }
  >();
  for (const row of (data ?? []) as Array<{
    id: string;
    description: string | null;
    image_url: string | null;
    stock_qty: number | null;
    product_master:
      | { description_ar?: string | null; description_en?: string | null }
      | { description_ar?: string | null; description_en?: string | null }[]
      | null;
  }>) {
    const master = Array.isArray(row.product_master)
      ? row.product_master[0]
      : row.product_master;
    const fromMaster =
      locale === "ar"
        ? master?.description_ar?.trim() || master?.description_en?.trim()
        : master?.description_en?.trim() || master?.description_ar?.trim();
    byId.set(row.id, {
      description: fromMaster || row.description?.trim() || null,
      imageUrl: row.image_url,
      stockQty: Math.max(0, Number(row.stock_qty ?? 0)),
    });
  }

  return pending.map((row) => ({
    ...row,
    options: row.options.map((option) => {
      const extra = byId.get(option.productId);
      return {
        ...option,
        description: option.description || extra?.description || null,
        imageUrl: option.imageUrl || extra?.imageUrl || null,
        stockQty: extra?.stockQty ?? option.stockQty,
      };
    }),
  }));
}
