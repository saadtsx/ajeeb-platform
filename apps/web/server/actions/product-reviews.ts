"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/get-session";
import { createClient } from "@/lib/supabase/server";

const reviewSchema = z.object({
  productMasterId: z.string().uuid(),
  merchantId: z.string().uuid(),
  productId: z.string().uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(3).max(1000),
});

export async function submitProductReviewAction(
  locale: string,
  formData: FormData
): Promise<{ error?: string; success?: string }> {
  const session = await getSessionUser();
  if (!session || session.role !== "customer") {
    return {
      error:
        locale === "ar"
          ? "سجّل الدخول كعميل لإضافة تقييم."
          : "Sign in as a customer to leave a review.",
    };
  }

  const parsed = reviewSchema.safeParse({
    productMasterId: formData.get("productMasterId"),
    merchantId: formData.get("merchantId"),
    productId: formData.get("productId"),
    rating: formData.get("rating"),
    comment: formData.get("comment"),
  });
  if (!parsed.success) {
    return {
      error:
        locale === "ar"
          ? "أدخل تقييماً من 1 إلى 5 وتعليقاً قصيراً."
          : "Enter a 1–5 rating and a short comment.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("product_reviews").upsert(
    {
      product_master_id: parsed.data.productMasterId,
      merchant_id: parsed.data.merchantId,
      customer_id: session.id,
      customer_name: session.fullName?.trim() || "Customer",
      rating: parsed.data.rating,
      comment: parsed.data.comment,
    } as never,
    { onConflict: "customer_id,product_master_id,merchant_id" }
  );

  if (error) {
    console.error("[reviews] submit:", error.message);
    return {
      error:
        locale === "ar"
          ? "تعذر حفظ التقييم. حاول مرة أخرى."
          : "Could not save your review. Please try again.",
    };
  }

  revalidatePath(
    `/${locale}/stores/${parsed.data.merchantId}/products/${parsed.data.productId}`
  );
  return {
    success:
      locale === "ar" ? "تم حفظ تقييمك." : "Your review was saved.",
  };
}
