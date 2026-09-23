import { NextResponse } from "next/server";
import { checkSupabaseConnectivity } from "@/lib/health/check-supabase";

export async function GET() {
  const timestamp = new Date().toISOString();
  const app = "ok" as const;
  const supabase = await checkSupabaseConnectivity();
  const healthy = supabase === "ok";

  return NextResponse.json(
    {
      status: healthy ? "ok" : "unavailable",
      timestamp,
      checks: {
        app,
        supabase,
      },
    },
    { status: healthy ? 200 : 503 }
  );
}
