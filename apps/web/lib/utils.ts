import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatSar(amount: number, locale = "ar-SA") {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "SAR",
    minimumFractionDigits: 2,
  }).format(amount);
}

/** Customer-facing minimum order copy — e.g. "Minimum order SAR 25.00". */
export function formatMinimumOrder(amount: number, locale = "ar-SA") {
  const ar = locale.startsWith("ar");
  const formatted = formatSar(amount, locale);
  return ar
    ? `الحد الأدنى للطلب ${formatted}`
    : `Minimum order ${formatted}`;
}

export function formatPhoneDisplay(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("966") && digits.length === 12) {
    return `+966 ${digits.slice(3, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`;
  }
  return phone;
}
