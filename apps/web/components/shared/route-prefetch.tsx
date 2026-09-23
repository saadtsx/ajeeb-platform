"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Prefetch in-app routes while the current page is idle. */
export function RoutePrefetch({ hrefs }: { hrefs: string[] }) {
  const router = useRouter();
  const hrefKey = hrefs.join("|");

  useEffect(() => {
    const list = hrefKey.split("|").filter(Boolean);
    const run = () => {
      for (const href of list) router.prefetch(href);
    };

    const idle =
      window.requestIdleCallback ??
      ((cb: () => void) => window.setTimeout(cb, 200));
    const cancel =
      window.cancelIdleCallback ?? ((id: number) => window.clearTimeout(id));
    const id = idle(run);
    return () => cancel(id as number);
  }, [hrefKey, router]);

  return null;
}
