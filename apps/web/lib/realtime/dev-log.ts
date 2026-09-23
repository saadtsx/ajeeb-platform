/** Development-only realtime lifecycle diagnostics (no tokens or PII). */
export function realtimeDevLog(
  event: string,
  detail?: Record<string, string | number | boolean | null | undefined>
) {
  if (process.env.NODE_ENV !== "development") return;
  if (detail) {
    console.debug("[ajeeb-realtime]", event, detail);
  } else {
    console.debug("[ajeeb-realtime]", event);
  }
}
