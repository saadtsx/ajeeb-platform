"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth/get-session";
import { errorMessage } from "@/lib/errors/messages";
import { updateMerchantSubscriptionAction } from "@/server/actions/admin-subscriptions";

const REVIEW_STATUSES = ["active", "rejected", "suspended"] as const;

export async function reviewMerchantAction(
  locale: string,
  merchantId: string,
  status: (typeof REVIEW_STATUSES)[number],
  reason?: string
): Promise<{ error?: string }> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "admin") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const trimmedReason = reason?.trim() ?? "";
  if (status === "rejected" && trimmedReason.length < 3) {
    return {
      error:
        locale === "ar"
          ? "أدخل سبب الرفض ليتمكن التاجر من تصحيح المستندات."
          : "Enter a rejection reason so the merchant can fix the documents.",
    };
  }

  const supabase = await createClient();
  const payload: Record<string, unknown> = { status };
  if (status === "rejected" || status === "suspended") {
    payload.admin_note = trimmedReason || null;
  }
  if (status === "active") {
    payload.admin_note = null;
  }

  const { error } = await supabase
    .from("merchants")
    .update(payload as never)
    .eq("id", merchantId);

  if (error) {
    return {
      error:
        locale === "ar"
          ? "تعذر تحديث حالة المتجر."
          : "Could not update merchant status.",
    };
  }

  if (status === "active" || status === "suspended" || status === "rejected") {
    await updateMerchantSubscriptionAction(
      locale,
      merchantId,
      status === "active",
      { confirmActiveOrders: true }
    );
  }

  revalidatePath(`/${locale}/admin/merchants`);
  revalidatePath(`/${locale}/admin/merchants/${merchantId}`);
  revalidatePath(`/${locale}/admin/pending-approvals`);
  revalidatePath(`/${locale}/admin`);
  revalidatePath(`/${locale}/merchant`, "layout");
  return {};
}

export async function updateMerchantStatusAction(
  locale: string,
  merchantId: string,
  status: "active" | "suspended"
): Promise<{ error?: string }> {
  return reviewMerchantAction(locale, merchantId, status);
}
