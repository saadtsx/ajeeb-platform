"use client";

import { useEffect, useState } from "react";
import { Lottie } from "lottie-react";

/** Thin wrapper around lottie-react's <Lottie>. `path` is a /public URL —
 * the library fetches and caches it itself, no manual fetch needed. Respects
 * prefers-reduced-motion by disabling autoplay/loop instead of forcing motion
 * on users who've asked for less of it. */
export function LottiePlayer({
  path,
  className,
  loop = true,
  autoplay = true,
  onComplete,
}: {
  path: string;
  className?: string;
  loop?: boolean;
  autoplay?: boolean;
  onComplete?: () => void;
}) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    <Lottie
      src={path}
      className={className}
      loop={reducedMotion ? false : loop}
      autoplay={!reducedMotion && autoplay}
      subscriptions={onComplete ? { complete: onComplete } : undefined}
    />
  );
}
