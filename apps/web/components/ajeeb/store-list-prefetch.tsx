"use client";

import { RoutePrefetch } from "@/components/shared/route-prefetch";

/** Prefetch visible store pages while the homepage is idle. */
export function StoreListPrefetch({ hrefs }: { hrefs: string[] }) {
  if (hrefs.length === 0) return null;
  return <RoutePrefetch hrefs={hrefs} />;
}
