import type { ErrorEvent } from "@sentry/core";

const SENSITIVE_KEY_RE =
  /^(password|token|secret|authorization|cookie|apikey|api_key|service_role|anon_key)$/i;

function scrubValue(value: unknown, depth = 0): unknown {
  if (depth > 5) return "[Truncated]";
  if (value == null || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    return value.map((item) => scrubValue(item, depth + 1));
  }

  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    out[key] = SENSITIVE_KEY_RE.test(key) ? "[Redacted]" : scrubValue(val, depth + 1);
  }
  return out;
}

function scrubEvent(event: ErrorEvent): ErrorEvent {
  if (event.request?.headers) {
    const headers = { ...event.request.headers };
    for (const key of Object.keys(headers)) {
      if (SENSITIVE_KEY_RE.test(key)) {
        headers[key] = "[Redacted]";
      }
    }
    event.request.headers = headers;
  }

  if (event.request?.cookies) {
    delete event.request.cookies;
  }

  if (event.extra) {
    event.extra = scrubValue(event.extra) as Record<string, unknown>;
  }

  if (event.contexts) {
    event.contexts = scrubValue(event.contexts) as typeof event.contexts;
  }

  return event;
}

function getEnvironment(): string {
  return (
    process.env.SENTRY_ENVIRONMENT?.trim() ||
    process.env.VERCEL_ENV?.trim() ||
    process.env.NODE_ENV ||
    "development"
  );
}

function getRelease(): string | undefined {
  const release =
    process.env.SENTRY_RELEASE?.trim() || process.env.VERCEL_GIT_COMMIT_SHA?.trim();
  return release || undefined;
}

function getTracesSampleRate(): number {
  return process.env.NODE_ENV === "production" ? 0.1 : 1.0;
}

/** True when the browser SDK is configured to send events. */
export function isClientMonitoringEnabled(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN?.trim());
}

/** Server / edge runtimes may use a server-only DSN or the public DSN. */
export function createServerSentryInitOptions() {
  const dsn =
    process.env.SENTRY_DSN?.trim() || process.env.NEXT_PUBLIC_SENTRY_DSN?.trim() || undefined;

  return {
    dsn,
    enabled: Boolean(dsn),
    sendDefaultPii: false,
    environment: getEnvironment(),
    release: getRelease(),
    tracesSampleRate: getTracesSampleRate(),
    beforeSend(event: ErrorEvent) {
      return scrubEvent(event);
    },
  };
}

/** Browser bundle only receives NEXT_PUBLIC_SENTRY_DSN. */
export function createClientSentryInitOptions() {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim() || undefined;

  return {
    dsn,
    enabled: Boolean(dsn),
    sendDefaultPii: false,
    environment: getEnvironment(),
    release: getRelease(),
    tracesSampleRate: getTracesSampleRate(),
    beforeSend(event: ErrorEvent) {
      return scrubEvent(event);
    },
  };
}
