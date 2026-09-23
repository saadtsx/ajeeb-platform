"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionUser } from "@/lib/auth/get-session";
import { errorMessage } from "@/lib/errors/messages";
import { MERCHANT_ASSIGN_DRIVER_STATUSES } from "@/lib/orders/statuses";
import {
  isDeliveryStatus,
  nextDeliveryStatuses,
  type DeliveryStatus,
} from "@/lib/deliveries/statuses";
import { DELIVERY_STATUS_TO_ORDER } from "@/lib/deliveries/status-map";
import {
  evaluateTransferEligibility,
  mapTransferRpcError,
  type TransferRpcRow,
} from "@/lib/deliveries/transfer";
import { DRIVER_OFFLINE_STATUS_ERROR } from "@/lib/drivers/pickup-guard";
import { getDriverShifts } from "@/server/queries/driver-shifts";
import { refreshStaleManualOffline } from "@/server/queries/driver-availability";
import { computeDriverOnline } from "@/lib/time/saudi";

const CUSTOMER_NOTIFICATION: Partial<
  Record<DeliveryStatus, { en: string; ar: string }>
> = {
  arrived_at_store: {
    en: "Your driver has arrived at the store.",
    ar: "وصل السائق إلى المتجر.",
  },
  picked_up: {
    en: "Driver has picked up order - on the way for delivery",
    ar: "استلم السائق الطلب - في الطريق للتوصيل",
  },
  arrived_at_customer: {
    en: "Your driver has arrived with your order.",
    ar: "وصل السائق بطلبك.",
  },
  delivered: {
    en: "Your order has been delivered.",
    ar: "تم تسليم طلبك.",
  },
  failed_delivery: {
    en: "Delivery could not be completed. We will follow up shortly.",
    ar: "تعذر إتمام التوصيل. سنتواصل معك قريباً.",
  },
};

const DELIVERY_FAILED_CUSTOMER_NOTIFICATION = {
  title: { ar: "فشل التسليم", en: "Delivery failed" },
  body: {
    ar: "تعذر إتمام توصيل طلبك.",
    en: "We could not complete your delivery.",
  },
} as const;

async function getCustomerNotificationLocale(
  supabase: Awaited<ReturnType<typeof createClient>>,
  customerId: string
): Promise<"ar" | "en"> {
  const { data } = await supabase
    .from("users")
    .select("locale")
    .eq("id", customerId)
    .maybeSingle();

  return (data as { locale?: string } | null)?.locale === "en" ? "en" : "ar";
}

async function insertInAppNotification(
  userId: string,
  title: string,
  body: string,
  orderId: string
) {
  await createAdminClient().rpc("insert_notification", {
    p_user_id: userId,
    p_title: title,
    p_body: body,
    p_data: { order_id: orderId },
  } as never);
}

async function notifyCustomer(
  customerId: string,
  orderId: string,
  locale: string,
  titleEn: string,
  titleAr: string,
  bodyEn: string,
  bodyAr: string
) {
  await insertInAppNotification(
    customerId,
    locale === "ar" ? titleAr : titleEn,
    locale === "ar" ? bodyAr : bodyEn,
    orderId
  );
}

export async function assignDriverAction(
  locale: string,
  orderId: string,
  driverId: string
): Promise<{ error?: string }> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "merchant" && session.role !== "admin") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const supabase = await createClient();

  const { data: order, error: orderError } = await supabase
    .from("orders")
    .select("id, merchant_id, status, customer_id")
    .eq("id", orderId)
    .single();

  if (orderError || !order) {
    return { error: errorMessage("orderNotFound", locale) };
  }

  const o = order as { merchant_id: string; status: string; customer_id: string };

  if (!MERCHANT_ASSIGN_DRIVER_STATUSES.includes(o.status as never)) {
    return {
      error:
        locale === "ar"
          ? "لا يمكن تعيين سائق لهذا الطلب في الحالة الحالية."
          : "Cannot assign a driver for this order status.",
    };
  }

  const { data: merchant } = await supabase
    .from("merchants")
    .select("owner_user_id, location")
    .eq("id", o.merchant_id)
    .single();

  if (
    session.role === "merchant" &&
    (!merchant ||
      (merchant as { owner_user_id: string }).owner_user_id !== session.id)
  ) {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const { data: driver } = await supabase
    .from("drivers")
    .select(
      "id, user_id, merchant_id, full_name, phone, status, is_available, unavailable_reason, manual_off_since, approved_for_all_merchants"
    )
    .eq("id", driverId)
    .single();

  if (!driver || (driver as { status: string }).status !== "active") {
    return {
      error:
        locale === "ar" ? "السائق غير متاح." : "Driver is not available.",
    };
  }

  const [refreshedDriver] = await refreshStaleManualOffline([
    driver as {
      id: string;
      is_available: boolean;
      unavailable_reason: string | null;
      manual_off_since: string | null;
    },
  ]);

  const driverShifts = await getDriverShifts(driverId);
  const { online: driverOnline } = computeDriverOnline(
    refreshedDriver.is_available,
    driverShifts
  );
  if (!driverOnline) {
    return {
      error:
        locale === "ar"
          ? "السائق غير متصل حالياً (خارج الوردية أو غير متاح). اختر سائقاً متصلاً."
          : "This driver is offline (outside shift or unavailable). Please choose an online driver.",
    };
  }

  const drv = driver as {
    id: string;
    user_id: string;
    full_name: string;
    phone: string;
    is_available: boolean;
    merchant_id: string | null;
    approved_for_all_merchants: boolean;
  };

  if (
    drv.merchant_id !== o.merchant_id &&
    !drv.approved_for_all_merchants &&
    session.role !== "admin"
  ) {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const { data: existingDelivery } = await supabase
    .from("deliveries")
    .select("id, status")
    .eq("order_id", orderId)
    .maybeSingle();

  if (
    existingDelivery &&
    (existingDelivery as { status: string }).status !== "failed_delivery"
  ) {
    return {
      error:
        locale === "ar"
          ? "تم تعيين سائق لهذا الطلب مسبقاً."
          : "A driver is already assigned to this order.",
    };
  }

  if (existingDelivery) {
    const { error: delUpdateError } = await supabase
      .from("deliveries")
      .update({
        driver_id: driverId,
        status: "assigned",
        assigned_at: new Date().toISOString(),
        picked_up_at: null,
        delivered_at: null,
        arrived_at_store_at: null,
        arrived_at_customer_at: null,
        failed_at: null,
        failure_note: null,
        proof_image_url: null,
      } as never)
      .eq("id", (existingDelivery as { id: string }).id);

    if (delUpdateError) return { error: delUpdateError.message };
  } else {
    const { error: delInsertError } = await supabase.from("deliveries").insert({
      order_id: orderId,
      driver_id: driverId,
      status: "assigned",
      assigned_at: new Date().toISOString(),
    } as never);

    if (delInsertError) return { error: delInsertError.message };
  }

  const assignNote = `Driver assigned: ${drv.full_name} · ${drv.phone}`;
  const promoteToDriverAssigned = o.status === "ready_for_pickup";

  const { error: orderUpdateError } = await supabase
    .from("orders")
    .update(
      {
        driver_id: driverId,
        ...(promoteToDriverAssigned ? { status: "driver_assigned" } : {}),
      } as never
    )
    .eq("id", orderId);

  if (orderUpdateError) return { error: orderUpdateError.message };

  const { error: historyError } = await supabase
    .from("order_status_history")
    .insert({
      order_id: orderId,
      status: promoteToDriverAssigned ? "driver_assigned" : o.status,
      changed_by: session.id,
      note: assignNote,
    } as never);

  if (historyError) return { error: historyError.message };

  await insertInAppNotification(
    drv.user_id,
    locale === "ar" ? "توصيل جديد" : "New delivery",
    locale === "ar"
      ? "تم تعيينك لتوصيل طلب جديد."
      : "You have been assigned a new delivery.",
    orderId
  );

  await notifyCustomer(
    o.customer_id,
    orderId,
    locale,
    "Driver assigned",
    "تم تعيين سائق",
    `Your driver is ${drv.full_name} (${drv.phone}).`,
    `سائقك هو ${drv.full_name} (${drv.phone}).`
  );

  revalidatePath(`/${locale}/merchant/orders`);
  revalidatePath(`/${locale}/merchant/orders/${orderId}`);
  revalidatePath(`/${locale}/driver/orders`);
  revalidatePath(`/${locale}/orders/${orderId}`);

  return {};
}

export async function transferDriverAction(
  locale: string,
  orderId: string,
  newDriverId: string
): Promise<{ error?: string }> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "merchant" && session.role !== "admin") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const supabase = await createClient();

  const { data: order, error: orderError } = await supabase
    .from("orders")
    .select("id, merchant_id, status, customer_id, order_number")
    .eq("id", orderId)
    .single();

  if (orderError || !order) {
    return { error: errorMessage("orderNotFound", locale) };
  }

  const o = order as {
    merchant_id: string;
    status: string;
    customer_id: string;
    order_number: string;
  };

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

  const { data: existingDelivery, error: deliveryError } = await supabase
    .from("deliveries")
    .select("id, status, driver_id")
    .eq("order_id", orderId)
    .maybeSingle();

  if (deliveryError || !existingDelivery) {
    return {
      error:
        locale === "ar"
          ? "لا يوجد توصيل نشط لهذا الطلب."
          : "No active delivery found for this order.",
    };
  }

  const del = existingDelivery as {
    id: string;
    status: DeliveryStatus;
    driver_id: string;
  };

  const { data: currentDriver } = await supabase
    .from("drivers")
    .select(
      "id, user_id, full_name, is_available, unavailable_reason, manual_off_since"
    )
    .eq("id", del.driver_id)
    .single();

  if (!currentDriver) {
    return { error: errorMessage("orderNotFound", locale) };
  }

  const [refreshedCurrent] = await refreshStaleManualOffline([
    currentDriver as {
      id: string;
      is_available: boolean;
      unavailable_reason: string | null;
      manual_off_since: string | null;
    },
  ]);
  const currentShifts = await getDriverShifts(del.driver_id);
  const { online: currentOnline } = computeDriverOnline(
    refreshedCurrent.is_available,
    currentShifts
  );

  const { data: newDriver } = await supabase
    .from("drivers")
    .select(
      "id, user_id, merchant_id, full_name, phone, status, is_available, unavailable_reason, manual_off_since, approved_for_all_merchants"
    )
    .eq("id", newDriverId)
    .single();

  if (!newDriver || (newDriver as { status: string }).status !== "active") {
    return {
      error:
        locale === "ar" ? "السائق غير متاح." : "Driver is not available.",
    };
  }

  const [refreshedNew] = await refreshStaleManualOffline([
    newDriver as {
      id: string;
      is_available: boolean;
      unavailable_reason: string | null;
      manual_off_since: string | null;
    },
  ]);
  const newShifts = await getDriverShifts(newDriverId);
  const { online: newOnline } = computeDriverOnline(
    refreshedNew.is_available,
    newShifts
  );

  const eligibility = evaluateTransferEligibility({
    deliveryStatus: del.status,
    currentDriverId: del.driver_id,
    newDriverId,
    currentDriverOnline: currentOnline,
    newDriverOnline: newOnline,
  });

  if (!eligibility.ok) {
    switch (eligibility.reason) {
      case "not_transferable_status":
        return {
          error:
            locale === "ar"
              ? "لا يمكن نقل الطلب بعد استلامه من المتجر."
              : "Cannot transfer after the order has been picked up.",
        };
      case "same_driver":
        return {
          error:
            locale === "ar" ? "اختر سائقاً مختلفاً." : "Choose a different driver.",
        };
      case "current_driver_online":
        return {
          error:
            locale === "ar"
              ? "السائق الحالي متصل. النقل متاح فقط عندما يكون السائق غير متصل."
              : "The current driver is online. Transfer is only available when they are offline.",
        };
      case "new_driver_offline":
        return {
          error:
            locale === "ar"
              ? "السائق الجديد غير متصل. اختر سائقاً متصلاً."
              : "The new driver is offline. Choose an online driver.",
        };
    }
  }

  const drv = newDriver as {
    id: string;
    user_id: string;
    full_name: string;
    phone: string;
    merchant_id: string | null;
    approved_for_all_merchants: boolean;
  };

  if (
    drv.merchant_id !== o.merchant_id &&
    !drv.approved_for_all_merchants &&
    session.role !== "admin"
  ) {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const previousDriver = currentDriver as {
    id: string;
    user_id: string;
    full_name: string;
  };

  const transferNote = `Driver reassigned: ${drv.full_name} · ${drv.phone}`;

  const { data: transferData, error: transferError } = await supabase.rpc(
    "transfer_delivery_atomic",
    {
      p_order_id: orderId,
      p_new_driver_id: newDriverId,
      p_expected_delivery_id: del.id,
      p_expected_current_driver_id: del.driver_id,
      p_history_note: transferNote,
    } as never
  );

  if (transferError) {
    console.error("[transfer_driver] RPC error:", transferError.message);
    return { error: mapTransferRpcError(transferError.message, locale) };
  }

  const transferRow = (
    Array.isArray(transferData) ? transferData[0] : transferData
  ) as TransferRpcRow | null;

  if (
    !transferRow?.delivery_id ||
    transferRow.new_driver_id !== newDriverId ||
    transferRow.previous_driver_id !== del.driver_id
  ) {
    return { error: errorMessage("orderNotFound", locale) };
  }

  await insertInAppNotification(
    previousDriver.user_id,
    locale === "ar" ? "تم نقل الطلب" : "Order transferred",
    locale === "ar"
      ? `تم نقل الطلب ${o.order_number} إلى سائق آخر.`
      : `Order ${o.order_number} was transferred to another driver.`,
    orderId
  );

  await insertInAppNotification(
    drv.user_id,
    locale === "ar" ? "توصيل جديد" : "New delivery",
    locale === "ar"
      ? "تم نقل طلب إليك من سائق آخر."
      : "An order was transferred to you from another driver.",
    orderId
  );

  await notifyCustomer(
    o.customer_id,
    orderId,
    locale,
    "Driver reassigned",
    "تم إعادة تعيين السائق",
    `Your new driver is ${drv.full_name} (${drv.phone}).`,
    `سائقك الجديد هو ${drv.full_name} (${drv.phone}).`
  );

  revalidatePath(`/${locale}/merchant/orders`);
  revalidatePath(`/${locale}/merchant/orders/${orderId}`);
  revalidatePath(`/${locale}/driver`);
  revalidatePath(`/${locale}/driver/orders`);
  revalidatePath(`/${locale}/orders/${orderId}`);

  return {};
}

export async function updateDeliveryStatusAction(
  locale: string,
  orderId: string,
  newStatus: DeliveryStatus,
  note?: string
): Promise<{ error?: string }> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "driver" && session.role !== "admin") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  if (!isDeliveryStatus(newStatus)) {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const supabase = await createClient();

  const { data: driver } = await supabase
    .from("drivers")
    .select("id, is_available, unavailable_reason, manual_off_since")
    .eq("user_id", session.id)
    .maybeSingle();

  if (!driver && session.role !== "admin") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const driverId = (driver as { id: string } | null)?.id;

  const { data: delivery, error: fetchError } = await supabase
    .from("deliveries")
    .select("id, status, driver_id, order_id")
    .eq("order_id", orderId)
    .single();

  if (fetchError || !delivery) {
    return { error: errorMessage("orderNotFound", locale) };
  }

  const del = delivery as {
    id: string;
    status: DeliveryStatus;
    driver_id: string;
    order_id: string;
  };

  if (session.role === "driver" && del.driver_id !== driverId) {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const allowed = nextDeliveryStatuses(del.status);
  if (!allowed.includes(newStatus)) {
    return {
      error:
        locale === "ar"
          ? "لا يمكن تحديث الحالة بهذا الترتيب."
          : "Invalid status transition.",
    };
  }

  if (newStatus === "picked_up") {
    const { data: orderForPickup } = await supabase
      .from("orders")
      .select("status")
      .eq("id", orderId)
      .maybeSingle();
    const orderStatus =
      (orderForPickup as { status?: string } | null)?.status ?? "";

    const { count: readyCount } = await supabase
      .from("order_status_history")
      .select("id", { count: "exact", head: true })
      .eq("order_id", orderId)
      .eq("status", "ready_for_pickup");

    const merchantReady =
      orderStatus === "ready_for_pickup" || (readyCount ?? 0) > 0;

    if (!merchantReady) {
      return {
        error:
          locale === "ar"
            ? "لا يمكن استلام الطلب قبل أن يحدّده المتجر كجاهز للاستلام."
            : "You can pick up only after the store marks the order ready for pickup.",
      };
    }
  }

  if (session.role === "driver" && driver) {
    const [refreshedDriver] = await refreshStaleManualOffline([
      driver as {
        id: string;
        is_available: boolean;
        unavailable_reason: string | null;
        manual_off_since: string | null;
      },
    ]);
    const driverShifts = await getDriverShifts(refreshedDriver.id);
    const { online: driverOnline } = computeDriverOnline(
      refreshedDriver.is_available,
      driverShifts
    );
    if (!driverOnline) {
      return {
        error:
          locale === "ar"
            ? DRIVER_OFFLINE_STATUS_ERROR.ar
            : DRIVER_OFFLINE_STATUS_ERROR.en,
      };
    }
  }

  if (newStatus === "delivered" && session.role === "driver") {
    const { data: proofCheck } = await supabase
      .from("deliveries")
      .select("proof_image_url")
      .eq("id", del.id)
      .single();
    const proofRow = proofCheck as { proof_image_url: string | null } | null;
    if (!proofRow?.proof_image_url) {
      return {
        error:
          locale === "ar"
            ? "يرجى رفع صورة إثبات التسليم أولاً."
            : "Please upload delivery proof first.",
      };
    }
  }

  const deliveryUpdate: Record<string, unknown> = { status: newStatus };

  if (newStatus === "arrived_at_store") {
    deliveryUpdate.arrived_at_store_at = new Date().toISOString();
  }
  if (newStatus === "picked_up") {
    deliveryUpdate.picked_up_at = new Date().toISOString();
  }
  if (newStatus === "arrived_at_customer") {
    deliveryUpdate.arrived_at_customer_at = new Date().toISOString();
  }
  if (newStatus === "delivered") {
    deliveryUpdate.delivered_at = new Date().toISOString();
  }
  if (newStatus === "failed_delivery") {
    deliveryUpdate.failed_at = new Date().toISOString();
    deliveryUpdate.failure_note = note?.trim() || null;
  }

  const { error: updateDelError } = await supabase
    .from("deliveries")
    .update(deliveryUpdate as never)
    .eq("id", del.id);

  if (updateDelError) return { error: updateDelError.message };

  const orderStatus = DELIVERY_STATUS_TO_ORDER[newStatus];
  if (orderStatus) {
    const { data: orderRow, error: orderFetchError } = await supabase
      .from("orders")
      .select("customer_id")
      .eq("id", orderId)
      .single();

    if (orderFetchError || !orderRow) {
      return { error: errorMessage("orderNotFound", locale) };
    }

    const customerId = (orderRow as { customer_id: string }).customer_id;

    const { error: orderError } = await supabase
      .from("orders")
      .update({ status: orderStatus } as never)
      .eq("id", orderId);

    if (orderError) return { error: orderError.message };

    const historyNote =
      note?.trim() ||
      (newStatus === "failed_delivery"
        ? locale === "ar"
          ? "فشل التسليم"
          : "Delivery failed"
        : null);

    const { error: historyError } = await supabase
      .from("order_status_history")
      .insert({
        order_id: orderId,
        status: orderStatus,
        changed_by: session.id,
        note: historyNote,
      } as never);

    if (historyError) return { error: historyError.message };

    if (newStatus === "failed_delivery") {
      const customerLocale = await getCustomerNotificationLocale(
        supabase,
        customerId
      );
      await insertInAppNotification(
        customerId,
        DELIVERY_FAILED_CUSTOMER_NOTIFICATION.title[customerLocale],
        DELIVERY_FAILED_CUSTOMER_NOTIFICATION.body[customerLocale],
        orderId
      );
    } else {
      const customerMsg = CUSTOMER_NOTIFICATION[newStatus];
      if (customerMsg) {
        await notifyCustomer(
          customerId,
          orderId,
          locale,
          "Order update",
          "تحديث الطلب",
          customerMsg.en,
          customerMsg.ar
        );
      }
    }
  }

  revalidatePath(`/${locale}/driver/orders`);
  revalidatePath(`/${locale}/driver/orders/${orderId}`);
  revalidatePath(`/${locale}/merchant/orders/${orderId}`);
  revalidatePath(`/${locale}/orders/${orderId}`);

  return {};
}

export async function uploadDeliveryProofAction(
  locale: string,
  orderId: string,
  formData: FormData
): Promise<{ error?: string; url?: string }> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "driver" && session.role !== "admin") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const file = formData.get("proof") as File | null;
  if (!file || file.size === 0) {
    return {
      error: locale === "ar" ? "يرجى اختيار صورة." : "Please select an image.",
    };
  }

  const supabase = await createClient();

  const { data: driver } = await supabase
    .from("drivers")
    .select("id")
    .eq("user_id", session.id)
    .maybeSingle();

  const { data: delivery } = await supabase
    .from("deliveries")
    .select("id, driver_id")
    .eq("order_id", orderId)
    .single();

  if (!delivery) return { error: errorMessage("orderNotFound", locale) };

  const del = delivery as { id: string; driver_id: string };
  if (
    session.role === "driver" &&
    driver &&
    del.driver_id !== (driver as { id: string }).id
  ) {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `${del.id}/${Date.now()}.${ext}`;
  const note = (formData.get("note") as string | null)?.trim() || null;

  const { error: uploadError } = await supabase.storage
    .from("delivery-proofs")
    .upload(path, file, { upsert: false, contentType: file.type });

  if (uploadError) return { error: uploadError.message };

  const { error: delError } = await supabase
    .from("deliveries")
    .update({ proof_image_url: path } as never)
    .eq("id", del.id);

  if (delError) return { error: delError.message };

  const driverId =
    (driver as { id: string } | null)?.id ?? del.driver_id;

  const { error: proofError } = await supabase.from("delivery_proofs").insert({
    delivery_id: del.id,
    driver_id: driverId,
    image_url: path,
    note,
  } as never);

  if (proofError) return { error: proofError.message };

  // The delivery-proofs bucket is private, so return a signed URL the client
  // can render immediately (the stored path itself is not directly viewable).
  const { data: signed } = await supabase.storage
    .from("delivery-proofs")
    .createSignedUrl(path, 3600);

  revalidatePath(`/${locale}/driver/orders/${orderId}`);
  revalidatePath(`/${locale}/merchant/orders/${orderId}`);
  revalidatePath(`/${locale}/orders/${orderId}`);

  return { url: signed?.signedUrl ?? undefined };
}
