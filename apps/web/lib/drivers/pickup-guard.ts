/** Drivers must be online to update any active delivery status. */

export const DRIVER_OFFLINE_STATUS_ERROR = {
  en: "You are offline. Go online before updating this order.",
  ar: "أنت غير متصل. فعّل وضع المتصل قبل تحديث الطلب.",
} as const;

export const DRIVER_OFFLINE_STATUS_MODAL = {
  title: { en: "You're offline", ar: "أنت غير متصل" },
  body: {
    en: "You can't update an order while offline. Go online first, then try again.",
    ar: "لا يمكنك تحديث الطلب وأنت غير متصل. فعّل وضع المتصل أولاً ثم حاول مرة أخرى.",
  },
} as const;
