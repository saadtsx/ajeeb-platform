/** Detect Supabase auth/network failures that should not crash SSR layouts. */
export function isAuthConnectivityError(err: unknown): boolean {
  const parts: string[] = [];
  if (err instanceof Error) {
    parts.push(err.message);
    if (err.cause instanceof Error) parts.push(err.cause.message);
    else if (err.cause != null) parts.push(String(err.cause));
  } else if (err && typeof err === "object" && "message" in err) {
    parts.push(String((err as { message: unknown }).message));
  } else {
    parts.push(String(err));
  }
  const combined = parts.join(" ").toLowerCase();
  return (
    combined.includes("fetch failed") ||
    combined.includes("enotfound") ||
    combined.includes("econnreset") ||
    combined.includes("und_err_connect_timeout") ||
    combined.includes("connect timeout") ||
    combined.includes("getaddrinfo") ||
    combined.includes("network request failed")
  );
}
