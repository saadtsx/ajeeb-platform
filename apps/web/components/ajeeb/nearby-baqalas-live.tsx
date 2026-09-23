"use client";

import { useEffect, useRef, useState } from "react";
import type { NearbyMerchant } from "@/server/queries/merchants";
import { refreshNearbyMerchantStatusAction } from "@/server/actions/merchant-status";

const REFRESH_INTERVAL_MS = 45_000;

/** Keeps each store card's Open/Closed badge in sync with real merchant_hours
 * state without a page refresh — polls on an interval and patches only the
 * `is_open` field per store, leaving everything else (list order, filters,
 * scroll position) untouched. */
export function useNearbyMerchantStatus(
  initialStores: NearbyMerchant[],
  lat: number,
  lng: number,
  isPreview: boolean
): NearbyMerchant[] {
  const [stores, setStores] = useState(initialStores);
  const storesRef = useRef(initialStores);

  useEffect(() => {
    storesRef.current = initialStores;
    setStores(initialStores);
  }, [initialStores]);

  useEffect(() => {
    if (isPreview || initialStores.length === 0) return;

    let cancelled = false;
    const id = window.setInterval(async () => {
      const snapshot = await refreshNearbyMerchantStatusAction(lat, lng);
      if (cancelled || snapshot.length === 0) return;

      const statusById = new Map(snapshot.map((s) => [s.id, s.is_open]));
      const current = storesRef.current;
      let changed = false;
      const next = current.map((store) => {
        const isOpen = statusById.get(store.id);
        if (isOpen === undefined || isOpen === store.is_open) return store;
        changed = true;
        return { ...store, is_open: isOpen };
      });

      if (changed) {
        storesRef.current = next;
        setStores(next);
      }
    }, REFRESH_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [lat, lng, isPreview, initialStores.length]);

  return stores;
}
