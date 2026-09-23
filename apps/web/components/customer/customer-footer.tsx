"use client";

import { useSyncExternalStore } from "react";
import { AjeebFooter } from "@/components/ajeeb/footer";
import { useCartData } from "@/lib/cart/cart-provider";

/** Tailwind `md` — same breakpoint as BottomNav `md:hidden`. */
const MD_QUERY = "(min-width: 768px)";

function subscribeMd(onChange: () => void) {
  const mq = window.matchMedia(MD_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function getMdSnapshot() {
  return window.matchMedia(MD_QUERY).matches;
}

/** Mobile-first: do not SSR the marketing footer (avoids image + 718px block). */
function getMdServerSnapshot() {
  return false;
}

/**
 * Desktop-only marketing footer for the customer shell.
 * Not mounted below `md`, so mobile PWAs do not request the footer art.
 * When the floating CartBar is visible, reserve space so footer links stay tappable.
 */
export function CustomerFooter({ locale }: { locale: string }) {
  const isMdUp = useSyncExternalStore(
    subscribeMd,
    getMdSnapshot,
    getMdServerSnapshot
  );
  const { ready, itemCount } = useCartData();
  const hasCart = ready && itemCount > 0;

  if (!isMdUp) return null;

  return (
    <div className={hasCart ? "pb-24" : undefined}>
      <AjeebFooter locale={locale} />
    </div>
  );
}
