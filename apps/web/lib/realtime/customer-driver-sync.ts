import type {
  CustomerDriverContact,
  CustomerDriverLoadState,
  CustomerOrderDriverResult,
} from "@/lib/realtime/types";
import { isCustomerDriverContactVisible } from "@/lib/orders/statuses";

/** Apply authoritative server driver sync result with generation/mount guards. */
export function applyCustomerDriverSyncResult(input: {
  result: CustomerOrderDriverResult;
  generation: number;
  activeGeneration: number;
  mounted: boolean;
  currentDriverId: string | null;
  currentDriver: CustomerDriverContact | null;
  currentLoadState: CustomerDriverLoadState;
}): {
  applied: boolean;
  driverId: string | null;
  driver: CustomerDriverContact | null;
  loadState: CustomerDriverLoadState;
} {
  const preserve = {
    applied: false,
    driverId: input.currentDriverId,
    driver: input.currentDriver,
    loadState: input.currentLoadState,
  };

  if (!input.mounted || input.generation !== input.activeGeneration) {
    return preserve;
  }

  if (!input.result.driverId || !input.result.driver) {
    return {
      applied: true,
      driverId: input.result.driverId,
      driver: null,
      loadState: input.result.driverId
        ? "DRIVER_UNAVAILABLE"
        : "NO_DRIVER",
    };
  }

  return {
    applied: true,
    driverId: input.result.driverId,
    driver: input.result.driver,
    loadState: "DRIVER_AVAILABLE",
  };
}

export function shouldSyncDriverAfterOrderEvent(input: {
  eventDriverId: string | null;
  knownDriverId: string | null;
}): "clear" | "sync" | "none" {
  if (input.eventDriverId === null && input.knownDriverId !== null) {
    return "clear";
  }
  if (
    input.eventDriverId !== null &&
    input.eventDriverId !== input.knownDriverId
  ) {
    return "sync";
  }
  return "none";
}

export function isDriverCardVisible(
  status: string,
  loadState: CustomerDriverLoadState
): boolean {
  if (!isCustomerDriverContactVisible(status)) return false;
  return (
    loadState === "DRIVER_LOADING" ||
    loadState === "DRIVER_AVAILABLE" ||
    loadState === "DRIVER_UNAVAILABLE" ||
    loadState === "DRIVER_FETCH_ERROR"
  );
}
