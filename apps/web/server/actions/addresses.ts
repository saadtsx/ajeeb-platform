"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { addressSchema } from "@/lib/validations/address";

export async function createAddressAction(
  locale: string,
  input: {
    label: string;
    addressLine: string;
    city?: string;
    latitude: number;
    longitude: number;
    isDefault?: boolean;
  }
): Promise<{ error?: string; id?: string }> {
  const parsed = addressSchema.safeParse({
    label: input.label,
    addressLine: input.addressLine,
    city: input.city,
    latitude: input.latitude,
    longitude: input.longitude,
    isDefault: input.isDefault,
  });

  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Invalid address" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { data, error } = await supabase.rpc("insert_customer_address", {
    p_label: parsed.data.label,
    p_address_line: parsed.data.addressLine,
    p_city: parsed.data.city ?? "",
    p_lat: parsed.data.latitude,
    p_lng: parsed.data.longitude,
    p_is_default: parsed.data.isDefault ?? false,
  } as never);

  if (error) {
    return { error: error.message };
  }

  // Do not revalidate the caller (/select-location) or sibling customer
  // routes here. Revalidating after insert_customer_address blocks the
  // action return (hangs Saving…) and races the client's addressId navigation.
  // The client navigates with the real id; destination pages read fresh rows.
  return { id: data as string };
}

export async function deleteAddressAction(locale: string, addressId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { error } = await supabase
    .from("customer_addresses")
    .delete()
    .eq("id", addressId)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/${locale}/addresses`);
  return { ok: true };
}

export async function setDefaultAddressAction(locale: string, addressId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { error } = await supabase.rpc("set_default_address", {
    p_address_id: addressId,
  } as never);

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/${locale}/addresses`);
  revalidatePath(`/${locale}/stores`);
  return { ok: true };
}
