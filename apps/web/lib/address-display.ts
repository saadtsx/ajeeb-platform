/** Short area label shown beside the address tag (e.g. "Al Olaya"). */
export function deliveryAreaFromAddress(
  addressLine: string,
  city?: string | null
): string {
  const trimmed = addressLine.trim();
  if (!trimmed) return city?.trim() ?? "";

  const commaPart = trimmed.split(",")[0]?.trim();
  if (commaPart && commaPart.length > 0) return commaPart;

  return city?.trim() ?? trimmed;
}

type SavedAddressPick = {
  id: string;
  label: string;
  address_line: string;
  city: string | null;
  is_default: boolean;
};

/**
 * Account saved-address pick: explicit id (not guest "current"), else default, else first.
 * Matches resolveCustomerAddress without a second fetch.
 */
export function pickSavedAddress<T extends SavedAddressPick>(
  addresses: T[],
  addressId?: string | null
): T | null {
  if (addressId && addressId !== "current") {
    const match = addresses.find((a) => a.id === addressId);
    if (match) return match;
  }
  return addresses.find((a) => a.is_default) ?? addresses[0] ?? null;
}

/** Navbar-consistent "Home · Al Olaya" — label + area, never guest cookie. */
export function formatSavedAddressContext(address: {
  label: string;
  address_line: string;
  city: string | null;
}): string {
  const area = deliveryAreaFromAddress(address.address_line, address.city);
  return [address.label, area].filter(Boolean).join(" · ");
}
