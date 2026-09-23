import type {
  CartItem,
  CartMerchantGroup,
  CartState,
  LegacyCartState,
} from "./types";

export function isCartEmpty(cart: CartState | null | undefined): boolean {
  return !cart || cart.groups.every((group) => group.items.length === 0);
}

export function cartHasItems(cart: CartState | null | undefined): boolean {
  return !isCartEmpty(cart);
}

export function flattenCartItems(cart: CartState | null | undefined): CartItem[] {
  return cart?.groups.flatMap((group) => group.items) ?? [];
}

export function findCartItem(
  cart: CartState | null | undefined,
  productId: string
): CartItem | undefined {
  if (!cart) return undefined;
  for (const group of cart.groups) {
    const item = group.items.find((line) => line.productId === productId);
    if (item) return item;
  }
  return undefined;
}

export function groupSubtotal(group: CartMerchantGroup): number {
  return group.items.reduce((sum, item) => sum + item.unitPriceSar * item.quantity, 0);
}

export function groupDeliveryFee(group: CartMerchantGroup): number {
  const subtotal = groupSubtotal(group);
  if (group.freeDeliveryThresholdSar > 0 && subtotal >= group.freeDeliveryThresholdSar) {
    return 0;
  }
  return group.deliveryFeeSar;
}

export function groupBelowMin(group: CartMerchantGroup): boolean {
  return groupSubtotal(group) < group.minOrderSar;
}

export function cartSubtotal(cart: CartState | null | undefined): number {
  if (!cart) return 0;
  return cart.groups.reduce((sum, group) => sum + groupSubtotal(group), 0);
}

export function cartDeliveryFee(cart: CartState | null | undefined): number {
  if (!cart) return 0;
  return cart.groups.reduce((sum, group) => sum + groupDeliveryFee(group), 0);
}

export function cartItemCount(cart: CartState | null | undefined): number {
  if (!cart) return 0;
  return cart.groups.reduce(
    (sum, group) =>
      sum + group.items.reduce((lineSum, item) => lineSum + item.quantity, 0),
    0
  );
}

export function pruneCart(cart: CartState | null): CartState | null {
  if (!cart) return null;
  const groups = cart.groups.filter((group) => group.items.length > 0);
  return groups.length ? { groups } : null;
}

function isCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<CartItem>;
  return (
    typeof item.productId === "string" &&
    typeof item.nameAr === "string" &&
    typeof item.nameEn === "string" &&
    typeof item.unit === "string" &&
    typeof item.unitPriceSar === "number" &&
    typeof item.quantity === "number"
  );
}

function isMerchantGroup(value: unknown): value is CartMerchantGroup {
  if (!value || typeof value !== "object") return false;
  const group = value as Partial<CartMerchantGroup>;
  return (
    typeof group.merchantId === "string" &&
    typeof group.merchantName === "string" &&
    typeof group.deliveryFeeSar === "number" &&
    typeof group.minOrderSar === "number" &&
    typeof group.freeDeliveryThresholdSar === "number" &&
    Array.isArray(group.items) &&
    group.items.every(isCartItem)
  );
}

export function normalizeCart(raw: unknown): CartState | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Partial<CartState> & Partial<LegacyCartState>;

  if (Array.isArray(value.groups)) {
    return pruneCart({ groups: value.groups.filter(isMerchantGroup) });
  }

  if (
    typeof value.merchantId === "string" &&
    typeof value.merchantName === "string" &&
    Array.isArray(value.items) &&
    value.items.every(isCartItem)
  ) {
    return pruneCart({
      groups: [
        {
          merchantId: value.merchantId,
          merchantName: value.merchantName,
          deliveryFeeSar: Number(value.deliveryFeeSar) || 0,
          minOrderSar: Number(value.minOrderSar) || 0,
          freeDeliveryThresholdSar: Number(value.freeDeliveryThresholdSar) || 0,
          items: value.items,
        },
      ],
    });
  }

  return null;
}

export function emptyMerchantGroup(
  merchantId: string,
  merchantName: string,
  merchantMeta?: {
    deliveryFeeSar: number;
    minOrderSar: number;
    freeDeliveryThresholdSar: number;
  }
): CartMerchantGroup {
  return {
    merchantId,
    merchantName,
    deliveryFeeSar: merchantMeta?.deliveryFeeSar ?? 0,
    minOrderSar: merchantMeta?.minOrderSar ?? 0,
    freeDeliveryThresholdSar: merchantMeta?.freeDeliveryThresholdSar ?? 0,
    items: [],
  };
}
