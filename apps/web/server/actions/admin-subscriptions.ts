"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth/get-session";
import { errorMessage } from "@/lib/errors/messages";

type ActionResult = {
  error?: string;
  needsConfirmation?: boolean;
  activeOrderCount?: number;
};

function msg(locale: string, en: string, ar: string) {
  return locale === "ar" ? ar : en;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function updateMerchantSubscriptionAction(
  locale: string,
  merchantId: string,
  active: boolean,
  options?: { confirmActiveOrders?: boolean }
): Promise<ActionResult> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "admin") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  if (!UUID_RE.test(merchantId)) {
    return {
      error: msg(locale, "Invalid merchant ID.", "معرّف المتجر غير صالح."),
    };
  }

  const supabase = await createClient();
  const { data: merchant, error: merchantError } = await supabase
    .from("merchants")
    .select("id, status, is_subscription_active")
    .eq("id", merchantId)
    .maybeSingle();

  if (merchantError || !merchant) {
    return {
      error: msg(locale, "Merchant not found.", "لم يتم العثور على المتجر."),
    };
  }

  const row = merchant as {
    id: string;
    status: string;
    is_subscription_active: boolean;
  };

  if (active) {
    if (row.status === "suspended") {
      return {
        error: msg(
          locale,
          "Cannot activate subscription for a suspended merchant.",
          "لا يمكن تفعيل اشتراك متجر موقوف."
        ),
      };
    }
    if (row.status === "rejected") {
      return {
        error: msg(
          locale,
          "Cannot activate subscription for a rejected merchant.",
          "لا يمكن تفعيل اشتراك متجر مرفوض."
        ),
      };
    }
  } else {
    const { count, error: countError } = await supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("merchant_id", merchantId)
      .not("status", "in", "(delivered,cancelled,rejected,delivery_failed)");

    if (countError) {
      return {
        error: msg(
          locale,
          "Could not verify active orders.",
          "تعذر التحقق من الطلبات النشطة."
        ),
      };
    }

    const activeOrderCount = count ?? 0;
    if (activeOrderCount > 0 && !options?.confirmActiveOrders) {
      return { needsConfirmation: true, activeOrderCount };
    }
  }

  const { error: merchantUpdateError } = await supabase
    .from("merchants")
    .update({ is_subscription_active: active } as never)
    .eq("id", merchantId);

  if (merchantUpdateError) {
    return {
      error: msg(
        locale,
        "Could not update merchant subscription flag.",
        "تعذر تحديث حالة اشتراك المتجر."
      ),
    };
  }

  const { data: existingSub } = await supabase
    .from("subscriptions")
    .select("id")
    .eq("merchant_id", merchantId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const subId = (existingSub as { id: string } | null)?.id;

  if (active) {
    if (subId) {
      const { error: subError } = await supabase
        .from("subscriptions")
        .update({
          status: "active",
          renewed_at: new Date().toISOString(),
        } as never)
        .eq("id", subId);

      if (subError) {
        return {
          error: msg(
            locale,
            "Store flag updated but subscription record could not be updated.",
            "تم تحديث علامة المتجر لكن تعذر تحديث سجل الاشتراك."
          ),
        };
      }
    } else {
      const { error: subError } = await supabase.from("subscriptions").insert({
        merchant_id: merchantId,
        plan: "monthly",
        status: "active",
        price_sar: 100,
      } as never);

      if (subError) {
        return {
          error: msg(
            locale,
            "Store flag updated but subscription record could not be created.",
            "تم تحديث علامة المتجر لكن تعذر إنشاء سجل الاشتراك."
          ),
        };
      }
    }
  } else if (subId) {
    const { error: subError } = await supabase
      .from("subscriptions")
      .update({ status: "cancelled" } as never)
      .eq("id", subId);

    if (subError) {
      return {
        error: msg(
          locale,
          "Store flag updated but subscription record could not be cancelled.",
          "تم تحديث علامة المتجر لكن تعذر إلغاء سجل الاشتراك."
        ),
      };
    }
  }

  revalidatePath(`/${locale}/admin/merchants`);
  revalidatePath(`/${locale}/admin/subscriptions`);
  revalidatePath(`/${locale}/admin`);
  return {};
}
