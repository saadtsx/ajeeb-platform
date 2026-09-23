"use client";

import { SELECTED_ADDRESS_KEY } from "@/lib/cart/types";
import { LOCATION_SELECTOR_COOKIE } from "@/lib/location/constants";
import {
  isPersistableSelector,
  LOCATION_SELECTOR_BOOT_COOKIE,
  SELECTOR_COOKIE_MAX_AGE_SECONDS,
} from "@/lib/location/selector-cookie";

function writeSelectorCookie(id: string) {
  if (typeof document === "undefined") return;
  if (!isPersistableSelector(id)) return;
  document.cookie = `${LOCATION_SELECTOR_COOKIE}=${encodeURIComponent(id)}; path=/; max-age=${SELECTOR_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
  document.cookie = `${LOCATION_SELECTOR_BOOT_COOKIE}=; path=/; max-age=0`;
}

function clearSelectorCookie() {
  if (typeof document === "undefined") return;
  document.cookie = `${LOCATION_SELECTOR_COOKIE}=; path=/; max-age=0`;
}

/** Persist the active selector to localStorage and a server-readable cookie. */
export function persistDeliverySelector(id: string) {
  if (typeof window === "undefined") return;
  if (!isPersistableSelector(id)) return;
  localStorage.setItem(SELECTED_ADDRESS_KEY, id);
  writeSelectorCookie(id);
}

export function getSelectedAddressId(): string | null {
  if (typeof window === "undefined") return null;
  const stored = localStorage.getItem(SELECTED_ADDRESS_KEY);
  return isPersistableSelector(stored) ? stored : null;
}

export function setSelectedAddressId(id: string) {
  persistDeliverySelector(id);
}

export function clearSelectedAddressId() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(SELECTED_ADDRESS_KEY);
  clearSelectorCookie();
}
