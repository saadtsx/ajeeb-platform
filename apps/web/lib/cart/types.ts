export type CartItem = {
  productId: string;
  nameAr: string;
  nameEn: string;
  unit: string;
  unitPriceSar: number;
  quantity: number;
  imageUrl?: string;
};

export type CartMerchantGroup = {
  merchantId: string;
  merchantName: string;
  deliveryFeeSar: number;
  minOrderSar: number;
  freeDeliveryThresholdSar: number;
  items: CartItem[];
};

export type CartState = {
  groups: CartMerchantGroup[];
};

/** @deprecated v1 single-store cart kept for localStorage migration. */
export type LegacyCartState = {
  merchantId: string;
  merchantName: string;
  deliveryFeeSar: number;
  minOrderSar: number;
  freeDeliveryThresholdSar: number;
  items: CartItem[];
};

export const CART_STORAGE_KEY = "ajeeb_cart_v2";
export const LEGACY_CART_STORAGE_KEY = "ajeeb_cart_v1";
export const SELECTED_ADDRESS_KEY = "ajeeb_selected_address_id";
