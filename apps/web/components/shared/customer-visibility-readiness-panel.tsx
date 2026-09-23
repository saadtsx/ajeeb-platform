import { Badge } from "@/components/ui/badge";
import {
  visibilityCheckDisplayLabel,
  visibilitySummaryLabel,
  type CustomerVisibilityReadiness,
  type VisibilityCheck,
  type VisibilitySummary,
} from "@/lib/merchants/customer-visibility-readiness";
import { cn } from "@/lib/utils";

function summaryVariant(
  summary: VisibilitySummary
): "success" | "default" | "muted" {
  if (summary === "visible_at_riyadh_preview") return "success";
  if (summary === "customer_eligible") return "default";
  return "muted";
}

function checkMark(check: VisibilityCheck): { symbol: string; className: string } {
  if (check.passed) {
    return { symbol: "✓", className: "text-status-ok" };
  }
  if (check.kind === "warning") {
    return { symbol: "⚠", className: "text-status-warn" };
  }
  if (check.kind === "info") {
    return { symbol: "✕", className: "text-ink-muted" };
  }
  return { symbol: "✕", className: "text-status-warn" };
}

export function CustomerVisibilityReadinessPanel({
  locale,
  readiness,
  compact = false,
}: {
  locale: string;
  readiness: CustomerVisibilityReadiness;
  compact?: boolean;
}) {
  const ar = locale === "ar";

  return (
    <div className={cn("space-y-2", compact ? "min-w-[13rem]" : "")}>
      <Badge variant={summaryVariant(readiness.summary)}>
        {visibilitySummaryLabel(readiness.summary, locale)}
      </Badge>
      <ul className={cn("grid gap-x-3 gap-y-0.5", compact ? "grid-cols-1" : "sm:grid-cols-2")}>
        {readiness.checkList.map((check) => {
          const mark = checkMark(check);
          return (
            <li
              key={check.id}
              className="flex items-start gap-1.5 text-[11px] leading-4 text-ink"
            >
              <span className={cn("mt-px font-bold", mark.className)} aria-hidden>
                {mark.symbol}
              </span>
              <span>
                {visibilityCheckDisplayLabel(check, locale)}
                {check.id === "riyadhPreviewCoverage" &&
                check.reason === "outside_riyadh_preview" &&
                readiness.distanceToRiyadhPreviewKm != null
                  ? ar
                    ? ` · ${readiness.distanceToRiyadhPreviewKm.toFixed(1)} كم`
                    : ` · ${readiness.distanceToRiyadhPreviewKm.toFixed(1)} km`
                  : null}
              </span>
            </li>
          );
        })}
      </ul>
      {readiness.summary === "customer_eligible" && (
        <p className="text-[10px] leading-4 text-ink-muted">
          {ar
            ? "مؤهل للعملاء داخل نطاق هذا المتجر — غير ظاهر في معاينة الصفحة الرئيسية بالرياض."
            : "Customer eligible inside this store’s own radius — not visible at the Riyadh homepage preview."}
        </p>
      )}
    </div>
  );
}
