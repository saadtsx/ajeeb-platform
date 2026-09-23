"use client";

import { useEffect, useState } from "react";
import type { CartState } from "./types";
import { CART_UPDATED_EVENT } from "./storage";
import {
  activeOrderForCart,
  readActiveOrder,
  type ActiveOrderContext,
} from "./active-order";

export function useActiveOrder(cart: CartState | null): ActiveOrderContext | null {
  const [activeOrder, setActiveOrder] = useState<ActiveOrderContext | null>(null);

  useEffect(() => {
    const refresh = () => {
      const merchantIds = cart?.groups.map((group) => group.merchantId) ?? [];
      setActiveOrder(activeOrderForCart(readActiveOrder(), merchantIds));
    };
    refresh();
    window.addEventListener(CART_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(CART_UPDATED_EVENT, refresh);
  }, [cart]);

  return activeOrder;
}
