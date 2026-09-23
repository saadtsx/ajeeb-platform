"use client";

import { useEffect, useState } from "react";
import { LocateIcon, PinIcon } from "@/components/ajeeb/icons";
import {
  formatSavedAddressContext,
  pickSavedAddress,
} from "@/lib/address-display";
import { getSelectedAddressId } from "@/lib/selected-address";
import type { CustomerAddressRow } from "@/server/queries/addresses";
import { ProfileActionRow } from "./profile-action-row";

function useAccountDeliveryAddress(
  addresses: CustomerAddressRow[],
  urlAddressId?: string | null
) {
  const initialId =
    urlAddressId && urlAddressId !== "current" ? urlAddressId : null;
  const [address, setAddress] = useState(() =>
    pickSavedAddress(addresses, initialId)
  );

  useEffect(() => {
    const urlOk =
      urlAddressId &&
      urlAddressId !== "current" &&
      addresses.some((row) => row.id === urlAddressId)
        ? urlAddressId
        : null;
    const stored = getSelectedAddressId();
    const storedOk =
      stored &&
      stored !== "current" &&
      addresses.some((row) => row.id === stored)
        ? stored
        : null;
    setAddress(pickSavedAddress(addresses, urlOk ?? storedOk));
  }, [addresses, urlAddressId]);

  return address;
}

export function ProfileIdentityLocation({
  addresses,
  urlAddressId,
}: {
  addresses: CustomerAddressRow[];
  urlAddressId?: string | null;
}) {
  const address = useAccountDeliveryAddress(addresses, urlAddressId);
  if (!address) return null;
  return (
    <p className="mt-1 flex items-center gap-1.5 text-xs font-medium leading-4 text-ajeeb-muted sm:text-sm">
      <PinIcon className="h-3.5 w-3.5 shrink-0 text-ajeeb" />
      <span className="min-w-0 truncate">{formatSavedAddressContext(address)}</span>
    </p>
  );
}

export function ProfileDeliveryLocationRow({
  locale,
  addresses,
  addressesError,
  urlAddressId,
}: {
  locale: string;
  addresses: CustomerAddressRow[];
  addressesError: string | null;
  urlAddressId?: string | null;
}) {
  const ar = locale === "ar";
  const address = useAccountDeliveryAddress(addresses, urlAddressId);
  const returnTo = `/${locale}/profile`;
  const href = `/${locale}/select-location?returnTo=${encodeURIComponent(returnTo)}`;
  const value = addressesError
    ? ar
      ? "تعذر تحميل الموقع"
      : "Could not load location"
    : address
      ? formatSavedAddressContext(address)
      : ar
        ? "حدد موقع التوصيل"
        : "Set delivery location";

  return (
    <ProfileActionRow
      href={href}
      icon={LocateIcon}
      title={ar ? "موقع التوصيل" : "Delivery location"}
      value={value}
    />
  );
}
