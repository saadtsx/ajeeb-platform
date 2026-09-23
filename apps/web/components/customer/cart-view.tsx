"use client";

import { CartContents } from "./cart-contents";

export function CartView({ locale }: { locale: string }) {
  return <CartContents locale={locale} variant="page" />;
}
