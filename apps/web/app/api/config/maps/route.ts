import { NextResponse } from "next/server";

/** Runtime maps key for Lightsail/PM2 — avoids rebuild when env is added after build. */
export async function GET() {
  const key =
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.GOOGLE_MAPS_API_KEY?.trim() ||
    null;

  return NextResponse.json(
    { key },
    {
      headers: {
        "Cache-Control": "private, no-store",
      },
    }
  );
}
