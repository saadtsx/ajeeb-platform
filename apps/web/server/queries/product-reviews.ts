import { createClient } from "@/lib/supabase/server";

export type ProductReviewRow = {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
  customerName: string;
};

export async function getProductReviews(
  productMasterId: string | null | undefined,
  merchantId: string
): Promise<ProductReviewRow[]> {
  if (!productMasterId) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("product_reviews")
    .select("id, rating, comment, created_at, customer_name")
    .eq("product_master_id", productMasterId)
    .eq("merchant_id", merchantId)
    .order("created_at", { ascending: false })
    .limit(40);

  if (error || !data) return [];

  return (data as Array<{
    id: string;
    rating: number;
    comment: string;
    created_at: string;
    customer_name: string | null;
  }>).map((row) => ({
    id: row.id,
    rating: row.rating,
    comment: row.comment,
    createdAt: row.created_at,
    customerName: row.customer_name?.trim() || "Customer",
  }));
}
