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
import { useRouter } from "next/navigation";
import type { CartItem } from "@/lib/cart/types";
import { useCart } from "@/lib/cart/cart-provider";
import { isRiyadhPreviewCoordinate } from "@/lib/location/constants";
import {
  GUEST_LOCATION_UPDATED_EVENT,
  setGuestLocation,
} from "@/lib/location/guest-location";
import { hasRealDeliveryLocation } from "@/lib/location/has-real-delivery-location";
import { LocationRequiredModal } from "./location-required-modal";

export type PendingAddIntent = {
  merchantId: string;
  merchantName: string;
  item: CartItem;
  merchantMeta: {
    deliveryFeeSar: number;
    minOrderSar: number;
    freeDeliveryThresholdSar: number;
  };
  toastMessage?: string | null;
};

type DeliveryLocationContextValue = {
  hasRealLocation: boolean;
  refreshLocation: () => void;
  openLocationModal: (pending?: PendingAddIntent) => void;
  guardedAddItem: (
    merchantId: string,
    merchantName: string,
    item: CartItem,
    merchantMeta?: PendingAddIntent["merchantMeta"],
    toastMessage?: string | null
  ) => void;
};

const DeliveryLocationContext = createContext<DeliveryLocationContextValue | null>(
  null
);

export function DeliveryLocationProvider({
  locale,
  hasAccountAddresses,
  children,
}: {
  locale: string;
  hasAccountAddresses: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const { addItem } = useCart();
  const [hasRealLocation, setHasRealLocation] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [geoBlocked, setGeoBlocked] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [pendingAdd, setPendingAdd] = useState<PendingAddIntent | null>(null);
  const pendingAddRef = useRef<PendingAddIntent | null>(null);

  useEffect(() => {
    pendingAddRef.current = pendingAdd;
  }, [pendingAdd]);

  const refreshLocation = useCallback(() => {
    setHasRealLocation(hasRealDeliveryLocation(hasAccountAddresses));
  }, [hasAccountAddresses]);

  useEffect(() => {
    refreshLocation();
    const onGuestUpdate = () => refreshLocation();
    window.addEventListener(GUEST_LOCATION_UPDATED_EVENT, onGuestUpdate);
    return () => window.removeEventListener(GUEST_LOCATION_UPDATED_EVENT, onGuestUpdate);
  }, [refreshLocation]);

  const flushPendingAdd = useCallback(() => {
    const pending = pendingAddRef.current;
    if (!pending) return;
    if (!hasRealDeliveryLocation(hasAccountAddresses)) return;
    addItem(
      pending.merchantId,
      pending.merchantName,
      pending.item,
      pending.merchantMeta,
      pending.toastMessage ?? null
    );
    setPendingAdd(null);
  }, [hasAccountAddresses, addItem]);

  const openLocationModal = useCallback((pending?: PendingAddIntent) => {
    if (pending) setPendingAdd(pending);
    setGeoBlocked(false);
    setModalOpen(true);
  }, []);

  const closeLocationModal = useCallback(() => {
    setModalOpen(false);
    setGeoLoading(false);
  }, []);

  const guardedAddItem = useCallback(
    (
      merchantId: string,
      merchantName: string,
      item: CartItem,
      merchantMeta?: PendingAddIntent["merchantMeta"],
      toastMessage?: string | null
    ) => {
      if (!hasRealDeliveryLocation(hasAccountAddresses)) {
        openLocationModal({
          merchantId,
          merchantName,
          item,
          merchantMeta: merchantMeta ?? {
            deliveryFeeSar: 0,
            minOrderSar: 0,
            freeDeliveryThresholdSar: 0,
          },
          toastMessage,
        });
        return;
      }
      addItem(merchantId, merchantName, item, merchantMeta, toastMessage ?? null);
    },
    [hasAccountAddresses, addItem, openLocationModal]
  );

  const handleUseCurrentLocation = useCallback(() => {
    setGeoBlocked(false);
    if (!navigator.geolocation) {
      setGeoBlocked(true);
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        if (isRiyadhPreviewCoordinate(lat, lng)) {
          setGeoLoading(false);
          setGeoBlocked(true);
          return;
        }
        setGuestLocation({
          lat,
          lng,
          label: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        });
        refreshLocation();
        setGeoLoading(false);
        setModalOpen(false);
        router.refresh();
        setTimeout(() => flushPendingAdd(), 0);
      },
      () => {
        setGeoLoading(false);
        setGeoBlocked(true);
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  }, [refreshLocation, router, flushPendingAdd]);

  const value = useMemo<DeliveryLocationContextValue>(
    () => ({
      hasRealLocation,
      refreshLocation,
      openLocationModal,
      guardedAddItem,
    }),
    [hasRealLocation, refreshLocation, openLocationModal, guardedAddItem]
  );

  return (
    <DeliveryLocationContext.Provider value={value}>
      {children}
      <LocationRequiredModal
        locale={locale}
        open={modalOpen}
        geoBlocked={geoBlocked}
        loading={geoLoading}
        onClose={closeLocationModal}
        onUseCurrentLocation={handleUseCurrentLocation}
      />
    </DeliveryLocationContext.Provider>
  );
}

export function useDeliveryLocation(): DeliveryLocationContextValue {
  const ctx = useContext(DeliveryLocationContext);
  if (!ctx) {
    throw new Error("useDeliveryLocation must be used within DeliveryLocationProvider");
  }
  return ctx;
}
