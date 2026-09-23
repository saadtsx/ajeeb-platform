import { createClient } from "@/lib/supabase/server";

export async function getNearbyMerchants(lat: number, lng: number) {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc(
    "get_nearby_merchants" as never,
    {
      user_lat: lat,
      user_lng: lng,
      max_results: 50,
    } as never
  );

  if (error) {
    console.error("get_nearby_merchants error:", error.message);
    return [];
  }

  return data ?? [];
}
