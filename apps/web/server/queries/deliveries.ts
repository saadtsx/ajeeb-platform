import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { DeliveryStatus } from "@/lib/deliveries/statuses";
import { refreshStaleManualOffline } from "@/server/queries/driver-availability";
import { getDriverShifts } from "@/server/queries/driver-shifts";
import { computeDriverOnline, saudiNow } from "@/lib/time/saudi";

export type DriverDeliveryListItem = {
  orderId: string;
  orderNumber: string;
  merchantName: string;
  merchantNameAr: string | null;
  deliveryAddress: string;
  totalSar: number;
  orderStatus: string;
  deliveryStatus: DeliveryStatus;
  assignedAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
};

export type DriverDashboardStats = {
  activeCount: number; // orders still to deliver (not delivered/failed)
  deliveredToday: number; // delivered today
  assignedToday: number; // newly assigned today
  deliveredThisMonth: number; // delivered in the current calendar month
  nextDelivery: DriverDeliveryListItem | null;
};

function mapDeliveryRow(row: Record<string, unknown>): DriverDeliveryListItem {
  const order = row.orders as Record<string, unknown>;
  const merchant = order.merchants as {
    business_name: string;
    business_name_ar: string | null;
  } | null;

  return {
    orderId: order.id as string,
    orderNumber: order.order_number as string,
    merchantName: merchant?.business_name ?? "Store",
    merchantNameAr: merchant?.business_name_ar ?? null,
    deliveryAddress: order.delivery_address_text as string,
    totalSar: Number(order.total_sar),
    orderStatus: order.status as string,
    deliveryStatus: row.status as DeliveryStatus,
    assignedAt: row.assigned_at as string | null,
    pickedUpAt: row.picked_up_at as string | null,
    deliveredAt: row.delivered_at as string | null,
  };
}

function isToday(iso: string | null) {
  if (!iso) return false;
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function isThisMonth(iso: string | null) {
  if (!iso) return false;
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
  );
}

export async function getDriverDashboardStats(
  driverId: string
): Promise<DriverDashboardStats> {
  const supabase = await createClient();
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
    .eq("driver_id", driverId)
    .order("assigned_at", { ascending: false });

  const rows = (data ?? []) as Array<Record<string, unknown>>;
  const mapped = rows.map(mapDeliveryRow);

  const active = mapped.filter(
    (d) =>
      d.deliveryStatus !== "delivered" &&
      d.deliveryStatus !== "failed_delivery"
  );
  const completed = mapped.filter((d) => d.deliveryStatus === "delivered");
  const deliveredToday = completed.filter((d) => isToday(d.deliveredAt));
  const assignedToday = mapped.filter((d) => isToday(d.assignedAt));
  const deliveredThisMonth = completed.filter((d) => isThisMonth(d.deliveredAt));

  return {
    activeCount: active.length,
    deliveredToday: deliveredToday.length,
    assignedToday: assignedToday.length,
    deliveredThisMonth: deliveredThisMonth.length,
    nextDelivery: active[0] ?? null,
  };
}

const DRIVER_DELIVERY_SELECT = `
  id, status, assigned_at, picked_up_at, delivered_at,
  orders!inner (
    id, order_number, status, total_sar, delivery_address_text,
    merchants (business_name, business_name_ar)
  )
`;

export type DriverOrderBoard = {
  toPickup: DriverDeliveryListItem[]; // assigned / arrived at store
  onTheWay: DriverDeliveryListItem[]; // picked up / arrived at customer
  deliveredToday: DriverDeliveryListItem[]; // delivered today
};

/** Driver's current orders grouped by stage for a vertical board view. */
export async function getDriverOrderBoard(
  driverId: string
): Promise<DriverOrderBoard> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("deliveries")
    .select(DRIVER_DELIVERY_SELECT)
    .eq("driver_id", driverId)
    .order("assigned_at", { ascending: false });

  const mapped = ((data ?? []) as Array<Record<string, unknown>>).map(
    mapDeliveryRow
  );

  return {
    toPickup: mapped.filter(
      (d) =>
        d.deliveryStatus === "assigned" ||
        d.deliveryStatus === "arrived_at_store"
    ),
    onTheWay: mapped.filter(
      (d) =>
        d.deliveryStatus === "picked_up" ||
        d.deliveryStatus === "arrived_at_customer"
    ),
    deliveredToday: mapped.filter(
      (d) => d.deliveryStatus === "delivered" && isToday(d.deliveredAt)
    ),
  };
}

/** Delivered orders within a time window, for the driver's history tab. */
export async function getDriverHistory(
  driverId: string,
  sinceISO: string,
  untilISO?: string
): Promise<DriverDeliveryListItem[]> {
  const supabase = await createClient();
  let query = supabase
    .from("deliveries")
    .select(DRIVER_DELIVERY_SELECT)
    .eq("driver_id", driverId)
    .eq("status", "delivered")
    .gte("delivered_at", sinceISO);

  if (untilISO) query = query.lt("delivered_at", untilISO);

  const { data } = await query.order("delivered_at", { ascending: false });

  return ((data ?? []) as Array<Record<string, unknown>>).map(mapDeliveryRow);
}

export async function getDriverDeliveries(driverId: string) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("deliveries")
    .select(
      `
      id,
      status,
      assigned_at,
      picked_up_at,
      delivered_at,
      orders!inner (
        id,
        order_number,
        status,
        total_sar,
        delivery_address_text,
        merchants (business_name, business_name_ar)
      )
    `
    )
    .eq("driver_id", driverId)
    .neq("status", "delivered")
    .neq("status", "failed_delivery")
    .order("assigned_at", { ascending: false });

  if (error || !data) return [];

  return data.map((row) => mapDeliveryRow(row as Record<string, unknown>));
}

export async function getDriverDeliveryDetail(
  driverId: string,
  orderId: string
) {
  const supabase = await createClient();

  const { data: delivery, error } = await supabase
    .from("deliveries")
    .select(
      `
      id,
      status,
      assigned_at,
      picked_up_at,
      delivered_at,
      arrived_at_store_at,
      arrived_at_customer_at,
      proof_image_url,
      failure_note,
      orders!inner (
        id,
        order_number,
        status,
        total_sar,
        payment_method,
        delivery_address_text,
        customer_id,
        merchant_id,
        merchants (
          business_name,
          business_name_ar,
          address_line,
          city,
          phone
        ),
        users (full_name, phone)
      )
    `
    )
    .eq("driver_id", driverId)
    .eq("order_id", orderId)
    .maybeSingle();

  if (error || !delivery) return null;

  const d = delivery as Record<string, unknown>;
  const order = d.orders as Record<string, unknown>;
  const merchant = order.merchants as Record<string, unknown> | null;
  const customer = order.users as { full_name?: string; phone?: string } | null;

  const { count: readyCount } = await supabase
    .from("order_status_history")
    .select("id", { count: "exact", head: true })
    .eq("order_id", orderId)
    .eq("status", "ready_for_pickup");

  const orderStatus = order.status as string;
  const readyForPickup =
    orderStatus === "ready_for_pickup" || (readyCount ?? 0) > 0;

  const { data: pickupCoords } = await supabase.rpc(
    "get_merchant_coordinates",
    { p_merchant_id: order.merchant_id as string } as never
  );

  // Assignment is already proven by the RLS-scoped deliveries query above.
  // Fulfillment GPS is service-role-only so a client JWT cannot IDOR another
  // order UUID through get_order_delivery_coordinates.
  const admin = createAdminClient();
  const { data: deliveryCoords } = await admin.rpc(
    "get_order_delivery_coordinates",
    { p_order_id: orderId } as never
  );

  const pickup =
    (pickupCoords as { lat: number; lng: number }[] | null)?.[0] ?? null;
  const dropoff =
    (deliveryCoords as { lat: number; lng: number }[] | null)?.[0] ?? null;

  // order_items has no driver RLS policy, so read line items with service-role.
  const { data: items } = await admin
    .from("order_items")
    .select("product_name, quantity, line_total_sar")
    .eq("order_id", orderId);

  let proofSignedUrl: string | null = null;
  if (d.proof_image_url) {
    const { data: signed } = await supabase.storage
      .from("delivery-proofs")
      .createSignedUrl(d.proof_image_url as string, 3600);
    proofSignedUrl = signed?.signedUrl ?? null;
  }

  return {
    delivery: {
      id: d.id as string,
      status: d.status as DeliveryStatus,
      assignedAt: d.assigned_at as string | null,
      pickedUpAt: d.picked_up_at as string | null,
      deliveredAt: d.delivered_at as string | null,
      arrivedAtStoreAt: d.arrived_at_store_at as string | null,
      arrivedAtCustomerAt: d.arrived_at_customer_at as string | null,
      proofImageUrl: proofSignedUrl,
      failureNote: d.failure_note as string | null,
    },
    order: {
      id: order.id as string,
      orderNumber: order.order_number as string,
      status: order.status as string,
      readyForPickup,
      totalSar: Number(order.total_sar),
      paymentMethod: order.payment_method as string,
      deliveryAddress: order.delivery_address_text as string,
    },
    merchant: {
      name: (merchant?.business_name as string) ?? "Store",
      nameAr: merchant?.business_name_ar as string | null,
      addressLine: (merchant?.address_line as string) ?? "",
      city: (merchant?.city as string) ?? "",
      phone: (merchant?.phone as string) ?? "",
      lat: pickup?.lat,
      lng: pickup?.lng,
    },
    customer: {
      name: customer?.full_name ?? "Customer",
      phone: customer?.phone ?? "",
      lat: dropoff?.lat,
      lng: dropoff?.lng,
    },
    items: items ?? [],
  };
}

export async function getDeliveryForMerchantOrder(orderId: string) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("deliveries")
    .select(
      `
      id,
      status,
      assigned_at,
      picked_up_at,
      delivered_at,
      proof_image_url,
      drivers (id, full_name, phone, is_available, unavailable_reason, manual_off_since)
    `
    )
    .eq("order_id", orderId)
    .maybeSingle();

  if (error || !data) return null;

  const row = data as Record<string, unknown>;
  let proofSignedUrl: string | null = null;
  let proofDownloadUrl: string | null = null;
  if (row.proof_image_url) {
    const path = row.proof_image_url as string;
    const { data: signed } = await supabase.storage
      .from("delivery-proofs")
      .createSignedUrl(path, 3600);
    proofSignedUrl = signed?.signedUrl ?? null;
    proofDownloadUrl = await createProofDownloadUrl(path, orderId);
  }

  const driver = row.drivers as {
    id?: string;
    full_name?: string;
    phone?: string;
    is_available?: boolean;
    unavailable_reason?: string | null;
    manual_off_since?: string | null;
  } | null;

  let driverIsOnline: boolean | null = null;
  if (driver?.id) {
    const [refreshed] = await refreshStaleManualOffline([
      {
        id: driver.id,
        is_available: driver.is_available ?? true,
        unavailable_reason: driver.unavailable_reason ?? null,
        manual_off_since: driver.manual_off_since ?? null,
      },
    ]);
    const shifts = await getDriverShifts(driver.id);
    driverIsOnline = computeDriverOnline(
      refreshed.is_available,
      shifts,
      saudiNow()
    ).online;
  }

  return {
    id: row.id as string,
    status: row.status as DeliveryStatus,
    assignedAt: row.assigned_at as string | null,
    pickedUpAt: row.picked_up_at as string | null,
    deliveredAt: row.delivered_at as string | null,
    proofImageUrl: proofSignedUrl,
    proofDownloadUrl,
    driverId: driver?.id ?? null,
    driverName: driver?.full_name ?? null,
    driverPhone: driver?.phone ?? null,
    driverIsOnline,
  };
}

/**
 * Signed URL that forces a download (Content-Disposition: attachment).
 * Uses the service-role client so it works from admin/merchant contexts
 * regardless of storage RLS policies.
 */
export async function createProofDownloadUrl(
  path: string,
  ref: string
): Promise<string | null> {
  const ext = path.split(".").pop()?.toLowerCase() || "jpg";
  const { data } = await createAdminClient()
    .storage.from("delivery-proofs")
    .createSignedUrl(path, 3600, {
      download: `delivery-proof-${ref}.${ext}`,
    });
  return data?.signedUrl ?? null;
}
