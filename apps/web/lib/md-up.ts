"use client";

import { useSyncExternalStore } from "react";

/** Tailwind `md` — same breakpoint as BottomNav `md:hidden` and CustomerFooter. */
export const MD_QUERY = "(min-width: 768px)";

function subscribeMd(onChange: () => void) {
  const mq = window.matchMedia(MD_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function getMdSnapshot() {
  return window.matchMedia(MD_QUERY).matches;
}

/** Mobile-first SSR: do not assume desktop chrome on the server. */
function getMdServerSnapshot() {
  return false;
}

export function useMdUp() {
  return useSyncExternalStore(subscribeMd, getMdSnapshot, getMdServerSnapshot);
}
