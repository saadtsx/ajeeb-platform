import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { withSentryConfig } from "@sentry/nextjs";

const withNextIntl = createNextIntlPlugin("./lib/i18n/request.ts");

function serverActionAllowedOrigins(): string[] {
  const origins = new Set<string>([
    "3.91.237.35",
    "localhost:3000",
    "127.0.0.1:3000",
    "[::1]:3000",
  ]);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (appUrl) {
    try {
      const host = new URL(appUrl).host;
      if (host) origins.add(host);
    } catch {
      // ignore invalid NEXT_PUBLIC_APP_URL
    }
  }
  return [...origins];
}

const securityHeaders = [
  { key: "X-DNS-Prefetch-Control", value: "on" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(self)",
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.join(__dirname),
  experimental: {
    serverActions: {
      bodySizeLimit: "50mb",
      allowedOrigins: serverActionAllowedOrigins(),
    },
    webpackMemoryOptimizations: true,
    optimizePackageImports: [
      "@supabase/ssr",
      "@supabase/supabase-js",
      "@sentry/nextjs",
      "next-intl",
    ],
  },
  serverExternalPackages: ["sharp", "xlsx"],
  webpack: (config, { dev }) => {
    if (config.cache && typeof config.cache === "object") {
      config.cache = {
        ...config.cache,
        compression: "gzip",
        maxMemoryGenerations: dev ? 1 : 5,
      };
    }
    config.ignoreWarnings = [
      ...(Array.isArray(config.ignoreWarnings) ? config.ignoreWarnings : []),
      { message: /Serializing big strings/ },
    ];
    return config;
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

const sentryBuildEnabled = Boolean(process.env.SENTRY_AUTH_TOKEN);

export default withSentryConfig(withNextIntl(nextConfig), {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !sentryBuildEnabled,
  telemetry: false,
  sourcemaps: {
    disable: !sentryBuildEnabled,
  },
});
