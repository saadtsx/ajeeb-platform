import * as Sentry from "@sentry/nextjs";
import { createServerSentryInitOptions } from "@/lib/monitoring/sentry-options";

Sentry.init(createServerSentryInitOptions());
