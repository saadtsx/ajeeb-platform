import { RIYADH_PREVIEW_COORDS } from "@/lib/location/constants";

/** Mean Earth radius (km). Approximates PostGIS geography ST_Distance for admin display. */
const EARTH_RADIUS_KM = 6371.0088;

export type CustomerVisibilityInput = {
  status: string;
  isSubscriptionActive: boolean;
  hasAvailableCatalog: boolean;
  latitude: number | null;
  longitude: number | null;
  serviceRadiusKm: number;
  /** True once the merchant has a real category set (merchants.category_id).
   * Missing category doesn't block the store from appearing to customers,
   * but it does break category-based discovery for it, so it's a warning
   * rather than a blocker. */
  hasCategory: boolean;
};

export type VisibilityFailReason =
  | "needs_approval"
  | "subscription_inactive"
  | "location_missing_invalid"
  | "outside_riyadh_preview"
  | "catalog_empty"
  | "category_missing";

export type VisibilitySummary =
  | "visible_at_riyadh_preview"
  | "customer_eligible"
  | "not_customer_visible";

export type VisibilityCheckId =
  | "approval"
  | "subscription"
  | "location"
  | "riyadhPreviewCoverage"
  | "catalog"
  | "category";

export type VisibilityCheckKind = "blocker" | "warning" | "info";

export type VisibilityCheck = {
  id: VisibilityCheckId;
  passed: boolean;
  kind: VisibilityCheckKind;
  reason: VisibilityFailReason | null;
};

export type CustomerVisibilityReadiness = {
  checks: {
    approval: boolean;
    subscription: boolean;
    location: boolean;
    coversRiyadhPreview: boolean;
    catalog: boolean;
    category: boolean;
  };
  checkList: VisibilityCheck[];
  failReasons: VisibilityFailReason[];
  /** Approval + subscription + valid location. Not Riyadh-preview coverage. Not catalog. */
  rpcEligible: boolean;
  /** rpcEligible and the merchant's own radius covers the Riyadh homepage preview pin. */
  visibleAtHomepagePreview: boolean;
  summary: VisibilitySummary;
  distanceToRiyadhPreviewKm: number | null;
};

export function isValidMerchantCoordinate(
  latitude: number | null,
  longitude: number | null
): boolean {
  if (latitude == null || longitude == null) return false;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return false;
  return latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
}

export function haversineDistanceKm(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(toLat - fromLat);
  const dLng = toRad(toLng - fromLng);
  const lat1 = toRad(fromLat);
  const lat2 = toRad(toLat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

function coversPoint(
  latitude: number,
  longitude: number,
  serviceRadiusKm: number,
  point: { lat: number; lng: number }
): { covers: boolean; distanceKm: number } {
  const distanceKm = haversineDistanceKm(
    latitude,
    longitude,
    point.lat,
    point.lng
  );
  const radius = Number.isFinite(serviceRadiusKm) ? serviceRadiusKm : 0;
  return { covers: radius > 0 && distanceKm <= radius, distanceKm };
}

export function evaluateCustomerVisibilityReadiness(
  input: CustomerVisibilityInput,
  previewPoint: { lat: number; lng: number } = RIYADH_PREVIEW_COORDS
): CustomerVisibilityReadiness {
  const approval = input.status === "active";
  const subscription = input.isSubscriptionActive === true;
  const location = isValidMerchantCoordinate(input.latitude, input.longitude);
  const catalog = input.hasAvailableCatalog === true;
  const category = input.hasCategory === true;

  let coversRiyadhPreview = false;
  let distanceToRiyadhPreviewKm: number | null = null;
  if (location && input.latitude != null && input.longitude != null) {
    const coverage = coversPoint(
      input.latitude,
      input.longitude,
      input.serviceRadiusKm,
      previewPoint
    );
    coversRiyadhPreview = coverage.covers;
    distanceToRiyadhPreviewKm = coverage.distanceKm;
  }

  const rpcEligible = approval && subscription && location;
  const visibleAtHomepagePreview = rpcEligible && coversRiyadhPreview;

  const checkList: VisibilityCheck[] = [
    {
      id: "approval",
      passed: approval,
      kind: "blocker",
      reason: approval ? null : "needs_approval",
    },
    {
      id: "subscription",
      passed: subscription,
      kind: "blocker",
      reason: subscription ? null : "subscription_inactive",
    },
    {
      id: "location",
      passed: location,
      kind: "blocker",
      reason: location ? null : "location_missing_invalid",
    },
    {
      id: "riyadhPreviewCoverage",
      passed: coversRiyadhPreview,
      kind: "info",
      reason:
        location && !coversRiyadhPreview ? "outside_riyadh_preview" : null,
    },
    {
      id: "catalog",
      passed: catalog,
      kind: "warning",
      reason: catalog ? null : "catalog_empty",
    },
    {
      id: "category",
      passed: category,
      kind: "warning",
      reason: category ? null : "category_missing",
    },
  ];

  const failReasons = checkList
    .map((check) => check.reason)
    .filter((reason): reason is VisibilityFailReason => reason != null);

  const summary: VisibilitySummary = visibleAtHomepagePreview
    ? "visible_at_riyadh_preview"
    : rpcEligible
      ? "customer_eligible"
      : "not_customer_visible";

  return {
    checks: {
      approval,
      subscription,
      location,
      coversRiyadhPreview,
      catalog,
      category,
    },
    checkList,
    failReasons,
    rpcEligible,
    visibleAtHomepagePreview,
    summary,
    distanceToRiyadhPreviewKm,
  };
}

export function withHypotheticalVisibility(
  input: CustomerVisibilityInput,
  patch: Partial<CustomerVisibilityInput>
): CustomerVisibilityReadiness {
  return evaluateCustomerVisibilityReadiness({ ...input, ...patch });
}

const FAIL_REASON_COPY: Record<
  VisibilityFailReason,
  { en: string; ar: string }
> = {
  needs_approval: { en: "Needs approval", ar: "يحتاج اعتماد" },
  subscription_inactive: {
    en: "Subscription inactive",
    ar: "الاشتراك غير مفعّل",
  },
  location_missing_invalid: {
    en: "Location missing/invalid",
    ar: "الموقع مفقود أو غير صالح",
  },
  outside_riyadh_preview: {
    en: "Outside Riyadh preview",
    ar: "خارج معاينة الرياض",
  },
  catalog_empty: { en: "Catalog empty", ar: "الكتالوج فارغ" },
  category_missing: {
    en: "Store category not set",
    ar: "لم يتم تحديد قسم المتجر",
  },
};

const CHECK_LABEL_COPY: Record<VisibilityCheckId, { en: string; ar: string }> =
  {
    approval: { en: "Approved", ar: "معتمد" },
    subscription: { en: "Subscription", ar: "الاشتراك" },
    location: { en: "Location", ar: "الموقع" },
    riyadhPreviewCoverage: { en: "Riyadh preview", ar: "معاينة الرياض" },
    catalog: { en: "Catalog", ar: "الكتالوج" },
    category: { en: "Category", ar: "القسم" },
  };

const SUMMARY_COPY: Record<VisibilitySummary, { en: string; ar: string }> = {
  visible_at_riyadh_preview: {
    en: "Customer visible at Riyadh preview",
    ar: "ظاهر للعملاء في معاينة الرياض",
  },
  customer_eligible: {
    en: "Customer eligible",
    ar: "مؤهل للعملاء",
  },
  not_customer_visible: {
    en: "Not customer-visible",
    ar: "غير ظاهر للعملاء",
  },
};

function pick(copy: { en: string; ar: string }, locale: string): string {
  return locale === "ar" ? copy.ar : copy.en;
}

export function visibilityFailReasonLabel(
  reason: VisibilityFailReason,
  locale: string
): string {
  return pick(FAIL_REASON_COPY[reason], locale);
}

export function visibilityCheckLabel(
  id: VisibilityCheckId,
  locale: string
): string {
  return pick(CHECK_LABEL_COPY[id], locale);
}

export function visibilitySummaryLabel(
  summary: VisibilitySummary,
  locale: string
): string {
  return pick(SUMMARY_COPY[summary], locale);
}

export function visibilityCheckDisplayLabel(
  check: VisibilityCheck,
  locale: string
): string {
  if (check.passed) return visibilityCheckLabel(check.id, locale);
  if (check.reason) return visibilityFailReasonLabel(check.reason, locale);
  if (check.id === "riyadhPreviewCoverage") {
    return locale === "ar"
      ? "معاينة الرياض تحتاج موقعاً صالحاً"
      : "Riyadh preview needs a valid location";
  }
  return visibilityCheckLabel(check.id, locale);
}

function yesNo(value: boolean, locale: string): string {
  if (locale === "ar") return value ? "نعم" : "لا";
  return value ? "Yes" : "No";
}

/**
 * Soft-confirm copy when Approve / Subscribe would leave blockers or warnings.
 * Returns null when no extra confirmation is needed.
 */
export function buildVisibilitySoftConfirmMessage(
  locale: string,
  action: "approve" | "subscribe",
  input: CustomerVisibilityInput
): string | null {
  const next = withHypotheticalVisibility(
    input,
    action === "approve"
      ? { status: "active" }
      : { isSubscriptionActive: true }
  );

  const remainingBlockers = next.checkList.filter(
    (check) => check.kind === "blocker" && !check.passed
  );
  const remainingWarnings = next.checkList.filter(
    (check) =>
      (check.kind === "warning" || check.kind === "info") &&
      !check.passed &&
      check.reason
  );

  if (remainingBlockers.length === 0 && remainingWarnings.length === 0) {
    return null;
  }

  const ar = locale === "ar";
  const lines: string[] = [];

  if (action === "approve") {
    lines.push(
      ar
        ? "الاعتماد لا يفعّل الاشتراك تلقائياً ولا يغيّر نطاق الخدمة أو موقع المتجر."
        : "Approving does not activate subscription, change service radius, or move the store location."
    );
  } else {
    lines.push(
      ar
        ? "تفعيل الاشتراك لا يعتمد المتجر تلقائياً ولا يغيّر نطاق الخدمة أو موقع المتجر."
        : "Activating subscription does not approve the store, change service radius, or move the store location."
    );
  }

  lines.push("");
  lines.push(
    ar
      ? `بعد هذا الإجراء: مؤهل للعملاء: ${yesNo(next.rpcEligible, locale)} · ظاهر في معاينة الرياض: ${yesNo(next.visibleAtHomepagePreview, locale)}`
      : `After this action: Customer eligible: ${yesNo(next.rpcEligible, locale)} · Visible at Riyadh preview: ${yesNo(next.visibleAtHomepagePreview, locale)}`
  );

  if (remainingBlockers.length > 0) {
    lines.push("");
    lines.push(ar ? "ما زال مطلوباً:" : "Still required:");
    for (const check of remainingBlockers) {
      if (check.reason) {
        lines.push(`• ${visibilityFailReasonLabel(check.reason, locale)}`);
      }
    }
  }

  if (remainingWarnings.length > 0) {
    lines.push("");
    lines.push(ar ? "تنبيهات:" : "Warnings:");
    for (const check of remainingWarnings) {
      if (check.reason) {
        let line = `• ${visibilityFailReasonLabel(check.reason, locale)}`;
        if (
          check.reason === "outside_riyadh_preview" &&
          next.distanceToRiyadhPreviewKm != null
        ) {
          const km = next.distanceToRiyadhPreviewKm.toFixed(1);
          line += ar
            ? ` (${km} كم، النطاق ${input.serviceRadiusKm} كم)`
            : ` (${km} km away, radius ${input.serviceRadiusKm} km)`;
        }
        lines.push(line);
      }
    }
  }

  lines.push("");
  lines.push(ar ? "هل تريد المتابعة؟" : "Continue?");
  return lines.join("\n");
}
