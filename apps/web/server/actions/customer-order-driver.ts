"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionUser } from "@/lib/auth/get-session";
import { isCustomerDriverContactVisible } from "@/lib/orders/statuses";
import type { CustomerOrderDriverResult } from "@/lib/realtime/types";

const EMPTY_RESULT: CustomerOrderDriverResult = {
  driverId: null,
  driver: null,
};

/** Sanitized assigned-driver contact for the authenticated customer's order. */
export async function getCustomerOrderDriverContactAction(
  orderId: string
): Promise<CustomerOrderDriverResult> {
  if (!orderId) return EMPTY_RESULT;

  const session = await getSessionUser();
  if (!session || session.role !== "customer") {
    return EMPTY_RESULT;
  }

  const supabase = await createClient();
  const { data: order, error } = await supabase
    .from("orders")
    .select("status, driver_id, customer_id")
    .eq("id", orderId)
    .eq("customer_id", session.id)
    .maybeSingle();

  if (error || !order) {
    return EMPTY_RESULT;
  }

  const row = order as {
    status: string;
    driver_id: string | null;
  };

  if (!row.driver_id || !isCustomerDriverContactVisible(row.status)) {
    return EMPTY_RESULT;
  }

  try {
    const admin = createAdminClient();
    const { data: driverRow } = await admin
      .from("drivers")
      .select("full_name, phone")
      .eq("id", row.driver_id)
      .maybeSingle();

    const driver = driverRow as { full_name: string; phone: string } | null;

    if (!driver?.full_name) {
      return { driverId: row.driver_id, driver: null };
    }

    return {
      driverId: row.driver_id,
      driver: {
        full_name: driver.full_name,
        phone: driver.phone ?? null,
      },
    };
  } catch {
    return EMPTY_RESULT;
  }
}
