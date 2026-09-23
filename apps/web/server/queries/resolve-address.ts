import {
  getAddressById,
  getDefaultAddress,
  type CustomerAddressRow,
} from "./addresses";

/** Resolves checkout/browse address: explicit id, else default, else first saved. */
export async function resolveCustomerAddress(
  addressId?: string | null
): Promise<CustomerAddressRow | null> {
  if (addressId) {
    const byId = await getAddressById(addressId);
    if (byId) return byId;
  }
  const defaultAddr = await getDefaultAddress();
  return defaultAddr;
}
