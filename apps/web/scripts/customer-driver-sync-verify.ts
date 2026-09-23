/**
 * Pure driver-sync state guards (no React / Supabase).
 * Run: npx tsx scripts/customer-driver-sync-verify.ts
 */
import {
  applyCustomerDriverSyncResult,
  isDriverCardVisible,
  shouldSyncDriverAfterOrderEvent,
} from "../lib/realtime/customer-driver-sync";

let passed = 0;
let failed = 0;

function ok(msg: string) {
  passed++;
  console.log(`  ✓ ${msg}`);
}

function fail(msg: string, detail?: string) {
  failed++;
  console.error(`  ✗ ${msg}`, detail ?? "");
}

function eq<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    fail(label, `expected ${String(expected)}, got ${String(actual)}`);
    return false;
  }
  ok(label);
  return true;
}

const driverA = { full_name: "Driver A", phone: "+966500000001" };
const driverB = { full_name: "Driver B", phone: "+966500000002" };

// Initial no driver
eq(
  shouldSyncDriverAfterOrderEvent({ eventDriverId: null, knownDriverId: null }),
  "none",
  "no driver event with no known id"
);

// Assign A
eq(
  shouldSyncDriverAfterOrderEvent({
    eventDriverId: "driver-a",
    knownDriverId: null,
  }),
  "sync",
  "assign triggers sync"
);

// Transfer A → B
eq(
  shouldSyncDriverAfterOrderEvent({
    eventDriverId: "driver-b",
    knownDriverId: "driver-a",
  }),
  "sync",
  "reassign triggers sync"
);

// Clear driver
eq(
  shouldSyncDriverAfterOrderEvent({
    eventDriverId: null,
    knownDriverId: "driver-a",
  }),
  "clear",
  "driver removal clears"
);

// RACE A: late A after B
{
  const genA = 1;
  const genB = 2;
  const appliedB = applyCustomerDriverSyncResult({
    result: { driverId: "driver-b", driver: driverB },
    generation: genB,
    activeGeneration: genB,
    mounted: true,
    currentDriverId: "driver-a",
    currentDriver: driverA,
    currentLoadState: "DRIVER_LOADING",
  });
  eq(appliedB.driverId, "driver-b", "B applied first");
  eq(appliedB.driver?.full_name, "Driver B", "B contact applied");

  const staleA = applyCustomerDriverSyncResult({
    result: { driverId: "driver-a", driver: driverA },
    generation: genA,
    activeGeneration: genB,
    mounted: true,
    currentDriverId: "driver-b",
    currentDriver: driverB,
    currentLoadState: "DRIVER_AVAILABLE",
  });
  eq(staleA.applied, false, "stale A response discarded");
}

// RACE B: unmount before response
{
  const stale = applyCustomerDriverSyncResult({
    result: { driverId: "driver-a", driver: driverA },
    generation: 3,
    activeGeneration: 3,
    mounted: false,
    currentDriverId: null,
    currentDriver: null,
    currentLoadState: "DRIVER_LOADING",
  });
  eq(stale.applied, false, "unmounted response discarded");
}

// driver_id null result
{
  const cleared = applyCustomerDriverSyncResult({
    result: { driverId: null, driver: null },
    generation: 4,
    activeGeneration: 4,
    mounted: true,
    currentDriverId: "driver-a",
    currentDriver: driverA,
    currentLoadState: "DRIVER_AVAILABLE",
  });
  eq(cleared.loadState, "NO_DRIVER", "null driver clears state");
}

// unavailable driver row
{
  const unavailable = applyCustomerDriverSyncResult({
    result: { driverId: "driver-a", driver: null },
    generation: 5,
    activeGeneration: 5,
    mounted: true,
    currentDriverId: null,
    currentDriver: null,
    currentLoadState: "DRIVER_LOADING",
  });
  eq(unavailable.loadState, "DRIVER_UNAVAILABLE", "missing contact is unavailable");
}

// UI visibility
eq(
  isDriverCardVisible("driver_assigned", "DRIVER_LOADING"),
  true,
  "loading card visible in driver_assigned"
);
eq(
  isDriverCardVisible("delivered", "DRIVER_AVAILABLE"),
  false,
  "card hidden after delivered"
);
eq(
  isDriverCardVisible("driver_assigned", "DRIVER_FETCH_ERROR"),
  false,
  "fetch error hides card"
);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
