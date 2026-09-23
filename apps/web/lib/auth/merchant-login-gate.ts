import type { SupabaseClient } from "@supabase/supabase-js";

export type MerchantLoginBlock =
  | { blocked: false }
  | { blocked: true; reason: "pending" | "rejected"; message: string };

export async function getMerchantLoginBlock(
  supabase: SupabaseClient,
  userId: string,
  locale: string
): Promise<MerchantLoginBlock> {
  const { data } = await supabase
    .from("merchants")
    .select("status")
    .eq("owner_user_id", userId)
    .maybeSingle();

  const status = (data as { status?: string } | null)?.status;
  if (!status || status === "active" || status === "suspended") {
    return { blocked: false };
  }

  if (status === "rejected") {
    return {
      blocked: true,
      reason: "rejected",
      message:
        locale === "ar"
          ? "تم رفض طلب التسجيل. تواصل مع الإدارة للمزيد."
          : "Your merchant application was rejected. Contact support for details.",
    };
  }

  return {
    blocked: true,
    reason: "pending",
    message:
      locale === "ar"
        ? "حسابك قيد المراجعة. سيتم إشعارك بعد موافقة الإدارة."
        : "Your account is pending admin approval. You can sign in once approved.",
  };
}
