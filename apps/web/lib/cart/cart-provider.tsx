"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { CartItem, CartState } from "./types";
import { CART_STORAGE_KEY, LEGACY_CART_STORAGE_KEY } from "./types";
import { readCart, writeCart } from "./storage";
import {
  cartItemCount,
  cartSubtotal,
  emptyMerchantGroup,
  pruneCart,
} from "./helpers";

type CartDataContextValue = {
  cart: CartState | null;
  ready: boolean;
  subtotal: number;
  itemCount: number;
  /** Bumps on every cart mutation — drives badge pulse animations. */
  revision: number;
  toastMessage: string | null;
  addItem: (
    merchantId: string,
    merchantName: string,
    item: CartItem,
    merchantMeta?: {
      deliveryFeeSar: number;
      minOrderSar: number;
      freeDeliveryThresholdSar: number;
    },
    toastMessage?: string | null
  ) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  removeMerchantGroups: (merchantIds: string[]) => void;
  replaceMerchantGroup: (
    merchantId: string,
    merchantName: string,
    items: CartItem[],
    merchantMeta?: {
      deliveryFeeSar: number;
      minOrderSar: number;
      freeDeliveryThresholdSar: number;
    }
  ) => void;
  clearCart: () => void;
};

type CartDrawerContextValue = {
  cartDrawerOpen: boolean;
  openCartDrawer: () => void;
  closeCartDrawer: () => void;
};

type CartContextValue = CartDataContextValue & CartDrawerContextValue;

const CartDataContext = createContext<CartDataContextValue | null>(null);
const CartDrawerContext = createContext<CartDrawerContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartState | null>(null);
  const [ready, setReady] = useState(false);
  const [revision, setRevision] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openCartDrawer = useCallback(() => setCartDrawerOpen(true), []);
  const closeCartDrawer = useCallback(() => setCartDrawerOpen(false), []);

  const bump = useCallback(() => {
    setRevision((n) => n + 1);
  }, []);

  const showToast = useCallback((message: string | null) => {
    if (!message) return;
    setToastMessage(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMessage(null), 2200);
  }, []);

  const persist = useCallback(
    (next: CartState | null, toast?: string | null) => {
      const pruned = pruneCart(next);
      setCart(pruned);
      writeCart(pruned);
      bump();
      if (toast) showToast(toast);
    },
    [bump, showToast]
  );

  useEffect(() => {
    setCart(readCart());
    setReady(true);

    const onStorage = (e: StorageEvent) => {
      if (e.key === CART_STORAGE_KEY || e.key === LEGACY_CART_STORAGE_KEY) {
        setCart(readCart());
      }
    };

    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const clearCart = useCallback(() => {
    setCartDrawerOpen(false);
    setToastMessage(null);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    persist(null);
  }, [persist]);

  const addItem = useCallback(
    (
      merchantId: string,
      merchantName: string,
      item: CartItem,
      merchantMeta?: {
        deliveryFeeSar: number;
        minOrderSar: number;
        freeDeliveryThresholdSar: number;
      },
      toast?: string | null
    ) => {
      const current = readCart();
      const groups = current?.groups ? [...current.groups] : [];
      const index = groups.findIndex((group) => group.merchantId === merchantId);
      const base =
        index >= 0
          ? groups[index]
          : emptyMerchantGroup(merchantId, merchantName, merchantMeta);

      const existing = base.items.find((line) => line.productId === item.productId);
      const items = existing
        ? base.items.map((line) =>
            line.productId === item.productId
              ? { ...line, quantity: line.quantity + item.quantity }
              : line
          )
        : [...base.items, item];

      const nextGroup = {
        ...base,
        merchantName,
        items,
      };

      if (index >= 0) {
        groups[index] = nextGroup;
      } else {
        groups.push(nextGroup);
      }

      persist({ groups }, toast ?? null);
    },
    [persist]
  );

  const updateQuantity = useCallback(
    (productId: string, quantity: number) => {
      const current = readCart();
      if (!current) return;
      const groups = current.groups.map((group) => {
        if (!group.items.some((item) => item.productId === productId)) return group;
        const items =
          quantity <= 0
            ? group.items.filter((item) => item.productId !== productId)
            : group.items.map((item) =>
                item.productId === productId ? { ...item, quantity } : item
              );
        return { ...group, items };
      });
      persist(pruneCart({ groups }));
    },
    [persist]
  );

  const removeItem = useCallback(
    (productId: string) => {
      updateQuantity(productId, 0);
    },
    [updateQuantity]
  );

  const removeMerchantGroups = useCallback(
    (merchantIds: string[]) => {
      const current = readCart();
      if (!current) return;
      const drop = new Set(merchantIds);
      persist(
        pruneCart({
          groups: current.groups.filter((group) => !drop.has(group.merchantId)),
        })
      );
    },
    [persist]
  );

  const replaceMerchantGroup = useCallback(
    (
      merchantId: string,
      merchantName: string,
      items: CartItem[],
      merchantMeta?: {
        deliveryFeeSar: number;
        minOrderSar: number;
        freeDeliveryThresholdSar: number;
      }
    ) => {
      const current = readCart();
      const groups = (current?.groups ?? []).filter(
        (group) => group.merchantId !== merchantId
      );
      if (items.length > 0) {
        const existing = current?.groups.find(
          (group) => group.merchantId === merchantId
        );
        groups.push({
          merchantId,
          merchantName,
          deliveryFeeSar:
            merchantMeta?.deliveryFeeSar ?? existing?.deliveryFeeSar ?? 0,
          minOrderSar: merchantMeta?.minOrderSar ?? existing?.minOrderSar ?? 0,
          freeDeliveryThresholdSar:
            merchantMeta?.freeDeliveryThresholdSar ??
            existing?.freeDeliveryThresholdSar ??
            0,
          items,
        });
      }
      persist(pruneCart(groups.length ? { groups } : null));
    },
    [persist]
  );

  const subtotal = cartSubtotal(cart);
  const itemCount = cartItemCount(cart);

  const dataValue = useMemo<CartDataContextValue>(
    () => ({
      cart,
      ready,
      subtotal,
      itemCount,
      revision,
      toastMessage,
      addItem,
      updateQuantity,
      removeItem,
      removeMerchantGroups,
      replaceMerchantGroup,
      clearCart,
    }),
    [
      cart,
      ready,
      subtotal,
      itemCount,
      revision,
      toastMessage,
      addItem,
      updateQuantity,
      removeItem,
      removeMerchantGroups,
      replaceMerchantGroup,
      clearCart,
    ]
  );

  const drawerValue = useMemo<CartDrawerContextValue>(
    () => ({
      cartDrawerOpen,
      openCartDrawer,
      closeCartDrawer,
    }),
    [cartDrawerOpen, openCartDrawer, closeCartDrawer]
  );

  return (
    <CartDrawerContext.Provider value={drawerValue}>
      <CartDataContext.Provider value={dataValue}>{children}</CartDataContext.Provider>
    </CartDrawerContext.Provider>
  );
}

export function useCartData(): CartDataContextValue {
  const ctx = useContext(CartDataContext);
  if (!ctx) {
    throw new Error("useCartData must be used within CartProvider");
  }
  return ctx;
}

export function useCartDrawer(): CartDrawerContextValue {
  const ctx = useContext(CartDrawerContext);
  if (!ctx) {
    throw new Error("useCartDrawer must be used within CartProvider");
  }
  return ctx;
}

export function useCart(): CartContextValue {
  return { ...useCartData(), ...useCartDrawer() };
}
