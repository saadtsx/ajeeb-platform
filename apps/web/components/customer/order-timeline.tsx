import {
  formatCustomerOrderStatus,
  formatCustomerOrderStatusDescription,
} from "@/lib/orders/display";
import { CloseIcon } from "@/components/ajeeb/icons";

const TRACKING_FLOW = [
  "placed",
  "pending",
  "accepted",
  "preparing",
  "ready_for_pickup",
  "driver_assigned",
  "arrived_at_store",
  "on_the_way",
  "arrived_at_customer",
  "delivered",
] as const;

type HistoryEntry = { status: string; note: string | null; created_at: string };

export type TimelineActivity = {
  id: string;
  createdAt: string;
  title: string;
  body: string;
};

/** Collapse pickup into a single "On the way" customer-facing step. */
function normalizeTrackingStatus(status: string): string {
  if (status === "picked_up" || status === "out_for_delivery") return "on_the_way";
  return status;
}

function flowIndex(status: string): number {
  const normalized = normalizeTrackingStatus(status);
  const idx = TRACKING_FLOW.indexOf(
    normalized as (typeof TRACKING_FLOW)[number]
  );
  if (idx >= 0) return idx;
  if (
    status === "rejected" ||
    status === "cancelled" ||
    status === "delivery_failed"
  ) {
    return -1;
  }
  return 0;
}

function isDriverReassignmentNote(note: string | null): boolean {
  if (!note) return false;
  const lower = note.toLowerCase();
  return (
    lower.startsWith("driver reassigned") ||
    lower.startsWith("driver transferred") ||
    lower.includes("reassigned:") ||
    note.includes("إعادة تعيين")
  );
}

function formatDriverNote(note: string | null, ar: boolean): string | null {
  if (!note) return null;

  const reassigned = note.match(
    /Driver (?:reassigned|transferred):\s*(.+?)(?:\s*[·•]\s*(.+))?$/i
  );
  if (reassigned) {
    const name = reassigned[1]?.trim() ?? "";
    const phone = reassigned[2]?.trim();
    if (ar) {
      return phone
        ? `السائق الجديد: ${name} · ${phone}`
        : `السائق الجديد: ${name}`;
    }
    return phone
      ? `New driver: ${name} · ${phone}`
      : `New driver: ${name}`;
  }

  // Legacy transfer format: "Driver transferred: Old → New"
  const legacyTransfer = note.match(
    /Driver transferred:\s*(.+?)\s*→\s*(.+)$/i
  );
  if (legacyTransfer) {
    const newName = legacyTransfer[2]?.trim() ?? "";
    return ar ? `السائق الجديد: ${newName}` : `New driver: ${newName}`;
  }

  const assigned = note.match(
    /Driver assigned:\s*(.+?)(?:\s*[·•]\s*(.+))?$/i
  );
  if (assigned) {
    const name = assigned[1]?.trim() ?? "";
    const phone = assigned[2]?.trim();
    if (ar) {
      return phone ? `السائق: ${name} · ${phone}` : `السائق: ${name}`;
    }
    return phone ? `Driver: ${name} · ${phone}` : `Driver: ${name}`;
  }

  return note;
}

function buildVisibleSteps(
  history: HistoryEntry[],
  currentStatus: string,
  fallbackCreatedAt = ""
): Array<HistoryEntry & { displayKey: string }> {
  if (
    currentStatus === "rejected" ||
    currentStatus === "cancelled" ||
    currentStatus === "delivery_failed"
  ) {
    const entries = history.length
      ? history
      : [
          {
            status: currentStatus,
            note: null,
            created_at: fallbackCreatedAt,
          },
        ];
    return entries.map((e, i) => ({ ...e, displayKey: `${e.status}-${i}` }));
  }

  const currentIdx = flowIndex(currentStatus);
  const historyByStatus = new Map<string, HistoryEntry>();
  const driverAssignedEntries: HistoryEntry[] = [];

  for (const entry of history) {
    const status = normalizeTrackingStatus(entry.status);
    if (status === "driver_assigned") {
      driverAssignedEntries.push({ ...entry, status });
      continue;
    }
    // Prefer earliest timestamp for the collapsed "on the way" step.
    if (!historyByStatus.has(status)) {
      historyByStatus.set(status, { ...entry, status });
    }
  }

  // Prefer the latest driver_assigned for the main step; keep earlier ones
  // as completed reassignment trail when there are multiple.
  if (driverAssignedEntries.length > 0) {
    historyByStatus.set(
      "driver_assigned",
      driverAssignedEntries[driverAssignedEntries.length - 1]
    );
  }

  const steps: Array<HistoryEntry & { displayKey: string }> = [];
  const normalizedCurrent = normalizeTrackingStatus(currentStatus);

  for (const status of TRACKING_FLOW) {
    const idx = flowIndex(status);
    if (idx > currentIdx && !historyByStatus.has(status)) continue;

    if (status === "driver_assigned" && driverAssignedEntries.length > 0) {
      driverAssignedEntries.forEach((entry, i) => {
        steps.push({
          ...entry,
          displayKey: `driver_assigned-${entry.created_at}-${i}`,
        });
      });
      continue;
    }

    const entry = historyByStatus.get(status);
    steps.push({
      status,
      note: entry?.note ?? null,
      created_at:
        entry?.created_at ??
        (status === normalizedCurrent ? fallbackCreatedAt : ""),
      displayKey: status,
    });
  }

  return steps;
}

export function OrderTimeline({
  locale,
  history,
  currentStatus,
  live = false,
  highlightStatus,
  activity = [],
  fallbackCreatedAt = "",
}: {
  locale: string;
  history: HistoryEntry[];
  currentStatus: string;
  live?: boolean;
  highlightStatus?: string | null;
  activity?: TimelineActivity[];
  /** Stable timestamp for steps missing history (e.g. order created_at). */
  fallbackCreatedAt?: string;
}) {
  const ar = locale === "ar";
  const isTerminal =
    currentStatus === "delivered" ||
    currentStatus === "cancelled" ||
    currentStatus === "rejected" ||
    currentStatus === "delivery_failed";
  const currentIdx = flowIndex(currentStatus);
  const normalizedCurrent = normalizeTrackingStatus(currentStatus);
  const visibleSteps = buildVisibleSteps(
    history,
    currentStatus,
    fallbackCreatedAt
  );

  function label(status: string, note: string | null) {
    if (status === "driver_assigned" && isDriverReassignmentNote(note)) {
      return ar ? "إعادة تعيين السائق" : "Driver reassigned";
    }
    return formatCustomerOrderStatus(status, locale);
  }

  return (
    <div>
      {!isTerminal && live && (
        <p className="mb-4 text-xs font-medium text-ajeeb-muted">
          {ar
            ? "يُحدَّث التتبع تلقائياً عند تغيّر حالة الطلب."
            : "Tracking updates automatically when your order status changes."}
        </p>
      )}
      <ol className="relative space-y-0">
        {visibleSteps.map((entry, idx) => {
          const stepIdx = flowIndex(entry.status);
          const isLastDriverAssignedStep =
            entry.status === "driver_assigned" &&
            visibleSteps
              .slice(idx + 1)
              .every((s) => s.status !== "driver_assigned");
          const isCurrent =
            entry.status === normalizedCurrent &&
            (entry.status !== "driver_assigned" || isLastDriverAssignedStep);
          const isComplete = !isCurrent && stepIdx < currentIdx && stepIdx >= 0;
          const isLast = idx === visibleSteps.length - 1;
          const isFailed =
            entry.status === "rejected" ||
            entry.status === "cancelled" ||
            entry.status === "delivery_failed";
          const isHighlighted =
            normalizeTrackingStatus(highlightStatus ?? "") === entry.status;
          const noteText = formatDriverNote(entry.note, ar);
          const descriptionText =
            noteText ?? formatCustomerOrderStatusDescription(entry.status, locale);

          return (
            <li
              key={entry.displayKey}
              className={`relative flex gap-3 pb-5 last:pb-0 ${
                isHighlighted ? "animate-timeline-step" : ""
              }`}
            >
              {!isLast && (
                <span
                  className={`absolute start-[15px] top-8 bottom-0 w-0.5 ${
                    isComplete ||
                    (entry.status === "driver_assigned" && !isCurrent)
                      ? "bg-ajeeb-green"
                      : "bg-ajeeb-border"
                  }`}
                  aria-hidden
                />
              )}
              <span
                className={`relative z-[1] flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                  isFailed
                    ? "bg-red-50 text-status-bad"
                    : isCurrent
                      ? "bg-ajeeb text-white ring-4 ring-ajeeb/20"
                      : isComplete ||
                          (entry.status === "driver_assigned" && !isCurrent)
                        ? "bg-ajeeb-green text-white"
                        : "border-2 border-ajeeb-border bg-white text-ajeeb-muted"
                }`}
                aria-hidden
              >
                {isFailed ? (
                  <CloseIcon className="h-3.5 w-3.5" />
                ) : isComplete ||
                  (entry.status === "driver_assigned" && !isCurrent) ? (
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                  </svg>
                ) : isCurrent ? (
                  <span className="h-2 w-2 rounded-full bg-white" />
                ) : (
                  idx + 1
                )}
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p
                  className={`text-sm font-extrabold ${
                    isCurrent ? "text-ajeeb" : "text-ajeeb-text"
                  }`}
                >
                  {label(entry.status, entry.note)}
                </p>
                {entry.created_at ? (
                  <p
                    className="mt-0.5 text-xs font-medium text-ajeeb-muted"
                    suppressHydrationWarning
                  >
                    {new Date(entry.created_at).toLocaleString(
                      ar ? "ar-SA" : "en-SA"
                    )}
                  </p>
                ) : null}
                {descriptionText && (
                  <p className="mt-1 text-xs font-semibold text-ajeeb-text">
                    {descriptionText}
                  </p>
                )}
              </div>
            </li>
          );
        })}
        {activity.map((event, idx) => (
          <li key={event.id} className="relative flex gap-3 pb-5 last:pb-0">
            {idx < activity.length - 1 && (
              <span
                className="absolute start-[15px] top-8 bottom-0 w-0.5 bg-ajeeb-border"
                aria-hidden
              />
            )}
            <span
              className="relative z-[1] flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-100 text-xs font-bold text-violet-700"
              aria-hidden
            >
              ·
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-sm font-extrabold text-ajeeb-text">{event.title}</p>
              <p
                className="mt-0.5 text-xs font-medium text-ajeeb-muted"
                suppressHydrationWarning
              >
                {new Date(event.createdAt).toLocaleString(ar ? "ar-SA" : "en-SA")}
              </p>
              <p className="mt-1 text-xs font-semibold text-ajeeb-text">{event.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
