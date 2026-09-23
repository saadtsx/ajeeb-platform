import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type CustomerAddressRow = {
  id: string;
  label: string;
  address_line: string;
  city: string | null;
  is_default: boolean;
  lat: number;
  lng: number;
};

export type CustomerAddressesResult = {
  ok: boolean;
  addresses: CustomerAddressRow[];
  error: string | null;
};

function mapRows(data: CustomerAddressRow[]): CustomerAddressRow[] {
  return data.map((row) => ({
    id: row.id,
    label: row.label,
    address_line: row.address_line,
    city: row.city,
    is_default: row.is_default,
    lat: Number(row.lat),
    lng: Number(row.lng),
  }));
}

/** Request-scoped dedupe — safe to call from layout + pages. */
export const getCustomerAddressesResult = cache(
  async function getCustomerAddressesResult(): Promise<CustomerAddressesResult> {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_my_addresses");

    if (error) {
      console.error("get_my_addresses error:", error.message);
      return { ok: false, addresses: [], error: error.message };
    }

    if (!data) {
      return { ok: true, addresses: [], error: null };
    }

    return {
      ok: true,
      addresses: mapRows(data as CustomerAddressRow[]),
      error: null,
    };
  }
);

export async function getCustomerAddresses(): Promise<CustomerAddressRow[]> {
  return (await getCustomerAddressesResult()).addresses;
}

export async function getAddressById(addressId: string) {
  const addresses = await getCustomerAddresses();
  return addresses.find((a) => a.id === addressId) ?? null;
}

export async function getDefaultAddress() {
  const addresses = await getCustomerAddresses();
  return addresses.find((a) => a.is_default) ?? addresses[0] ?? null;
}
