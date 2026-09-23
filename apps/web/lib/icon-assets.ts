/**
 * Ajeeb brand icon system — duotone SVGs (nav, category, trust, UI).
 * React components live under components/ajeeb/icons/brand/.
 * Static copies under /public/icons/ for design handoff.
 */
export const ICON_BRAND_COLORS = {
  primary: "#5607a8",
  muted: "#6b6480",
  chipBg: "#f2e8ff",
  chipRing: "#ead9fb",
  accentSoft: "#c4a8f0",
} as const;

export const NAV_ICON_PATHS = {
  homeOutline: "/icons/nav/home-outline.svg",
  homeFilled: "/icons/nav/home-filled.svg",
  storesOutline: "/icons/nav/stores-outline.svg",
  storesFilled: "/icons/nav/stores-filled.svg",
  cartOutline: "/icons/nav/cart-outline.svg",
  cartFilled: "/icons/nav/cart-filled.svg",
  ordersOutline: "/icons/nav/orders-outline.svg",
  ordersFilled: "/icons/nav/orders-filled.svg",
  profileOutline: "/icons/nav/profile-outline.svg",
  profileFilled: "/icons/nav/profile-filled.svg",
} as const;

export const CATEGORY_ICON_PATHS = {
  basket: "/icons/category/basket.svg",
  fruit: "/icons/category/fruit.svg",
  dairy: "/icons/category/dairy.svg",
  bread: "/icons/category/bread.svg",
  meat: "/icons/category/meat.svg",
  water: "/icons/category/water.svg",
  snack: "/icons/category/snack.svg",
  drinks: "/icons/category/drinks.svg",
  household: "/icons/category/household.svg",
} as const;

export const TRUST_ICON_PATHS = {
  fastDelivery: "/icons/trust/fast-delivery.svg",
  localBaqala: "/icons/trust/local-baqala.svg",
  payOnDelivery: "/icons/trust/pay-on-delivery.svg",
} as const;

export const UI_ICON_PATHS = {
  locationPin: "/icons/ui/location-pin.svg",
  offersPercent: "/icons/ui/offers-percent.svg",
} as const;

export type NavBrandIconName =
  | "home"
  | "stores"
  | "cart"
  | "orders"
  | "profile";

export type CategoryBrandIconName = keyof typeof CATEGORY_ICON_PATHS;

export type TrustBrandIconName = keyof typeof TRUST_ICON_PATHS;
