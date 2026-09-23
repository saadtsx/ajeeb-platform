import type { DeliveryStatus } from "@/lib/deliveries/statuses";

/** Maps delivery milestone statuses onto customer-facing order statuses. */
export const DELIVERY_STATUS_TO_ORDER: Partial<Record<DeliveryStatus, string>> =
  {
    arrived_at_store: "arrived_at_store",
    picked_up: "on_the_way",
    arrived_at_customer: "arrived_at_customer",
    delivered: "delivered",
    // Failed delivery is distinct from customer/merchant cancellation.
    failed_delivery: "delivery_failed",
  };
