// Preset reasons a driver can pick when going offline. The preset key is stored
// in drivers.unavailable_reason; any other value is treated as free custom text.
export const OFFLINE_REASON_PRESETS: {
  key: string;
  en: string;
  ar: string;
}[] = [
  { key: "lunch", en: "Lunch", ar: "غداء" },
  { key: "prayer", en: "Namaz", ar: "صلاة" },
  { key: "bike_breakdown", en: "Bike breakdown", ar: "عطل في الدراجة" },
  { key: "other", en: "Others", ar: "أخرى" },
];

/** Human-readable offline reason (localized for known presets, raw otherwise). */
export function formatOfflineReason(
  reason: string | null | undefined,
  isAr: boolean
): string | null {
  if (!reason) return null;
  const preset = OFFLINE_REASON_PRESETS.find((p) => p.key === reason);
  if (preset) return isAr ? preset.ar : preset.en;
  return reason;
}
