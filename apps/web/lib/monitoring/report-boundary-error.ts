import * as Sentry from "@sentry/nextjs";
import { isClientMonitoringEnabled } from "@/lib/monitoring/sentry-options";

type ErrorBoundarySource = "global" | "locale" | "merchant";

let lastDevReportKey: string | null = null;

function reportKey(error: Error & { digest?: string }, boundary: ErrorBoundarySource): string {
  return `${boundary}:${error.digest ?? `${error.name}:${error.message}`}`;
}

/** Reports an unexpected client error boundary failure to Sentry. No-ops when DSN is unset. */
export function reportBoundaryError(
  error: Error & { digest?: string },
  boundary: ErrorBoundarySource
): void {
  if (!isClientMonitoringEnabled()) return;

  // Server-rendered failures are reported via onRequestError; digest marks a server-origin error.
  if (process.env.NODE_ENV === "production" && error.digest) return;

  const key = reportKey(error, boundary);
  if (process.env.NODE_ENV === "development" && key === lastDevReportKey) return;
  lastDevReportKey = key;

  Sentry.withScope((scope) => {
    scope.setTag("error.boundary", boundary);
    if (error.digest) {
      scope.setExtra("digest", error.digest);
    }
    Sentry.captureException(error);
  });
}
