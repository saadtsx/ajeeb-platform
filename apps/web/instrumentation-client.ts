import * as Sentry from "@sentry/nextjs";
import { createClientSentryInitOptions } from "@/lib/monitoring/sentry-options";

Sentry.init(createClientSentryInitOptions());

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
