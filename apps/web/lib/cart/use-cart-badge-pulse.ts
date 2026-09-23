"use client";

import { useEffect, useState } from "react";
import { useCartData } from "./cart-provider";

/** Brief scale pulse when cart quantity changes. */
export function useCartBadgePulse() {
  const { revision, ready, itemCount } = useCartData();
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    if (!ready) return;
    setPulse(true);
    const t = setTimeout(() => setPulse(false), 450);
    return () => clearTimeout(t);
  }, [revision, ready]);

  return { pulse, itemCount, ready };
}
