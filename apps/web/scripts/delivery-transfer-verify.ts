/**
 * Pure transfer / offline / previous-driver / failed-delivery mapping guards.
 * Run: npx tsx scripts/delivery-transfer-verify.ts
 */
import { readFileSync } from "fs";
import { resolve } from "path";
import { DELIVERY_STATUS_TO_ORDER } from "../lib/deliveries/status-map";
import {
  evaluateTransferEligibility,
  isKnownTransferRpcErrorCode,
  mapTransferRpcError,
  parseTransferRpcErrorCode,
  removeDeliveryFromList,
  shouldRemoveDeliveryCard,
  TRANSFER_RPC_ERROR_CODES,
} from "../lib/deliveries/transfer";
import { canTransferDelivery } from "../lib/deliveries/statuses";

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

console.log("Delivery transfer / offline / previous-driver verification\n");

// --- failed_delivery → delivery_failed (not cancelled) ---
eq(
  DELIVERY_STATUS_TO_ORDER.failed_delivery,
  "delivery_failed",
  "failed_delivery maps to delivery_failed"
);
eq(
  DELIVERY_STATUS_TO_ORDER.failed_delivery === "cancelled",
  false,
  "failed_delivery does not map to cancelled"
);
eq(
  DELIVERY_STATUS_TO_ORDER.delivered,
  "delivered",
  "delivered still maps to delivered"
);

// --- transferable statuses (pre-pickup only) ---
eq(canTransferDelivery("assigned"), true, "assigned is transferable");
eq(
  canTransferDelivery("arrived_at_store"),
  true,
  "arrived_at_store is transferable"
);
eq(canTransferDelivery("picked_up"), false, "picked_up is not transferable");
eq(
  canTransferDelivery("arrived_at_customer"),
  false,
  "arrived_at_customer is not transferable"
);
eq(canTransferDelivery("delivered"), false, "delivered is not transferable");

// --- offline previous driver + online replacement ---
{
  const okTransfer = evaluateTransferEligibility({
    deliveryStatus: "assigned",
    currentDriverId: "driver-a",
    newDriverId: "driver-b",
    currentDriverOnline: false,
    newDriverOnline: true,
  });
  eq(okTransfer.ok, true, "offline→online transfer allowed");
}

{
  const blocked = evaluateTransferEligibility({
    deliveryStatus: "assigned",
    currentDriverId: "driver-a",
    newDriverId: "driver-b",
    currentDriverOnline: true,
    newDriverOnline: true,
  });
  eq(blocked.ok, false, "online previous driver blocks transfer");
  if (!blocked.ok) {
    eq(
      blocked.reason,
      "current_driver_online",
      "block reason is current_driver_online"
    );
  }
}

{
  const blocked = evaluateTransferEligibility({
    deliveryStatus: "assigned",
    currentDriverId: "driver-a",
    newDriverId: "driver-b",
    currentDriverOnline: false,
    newDriverOnline: false,
  });
  eq(blocked.ok, false, "offline replacement blocks transfer");
  if (!blocked.ok) {
    eq(blocked.reason, "new_driver_offline", "block reason is new_driver_offline");
  }
}

{
  const blocked = evaluateTransferEligibility({
    deliveryStatus: "picked_up",
    currentDriverId: "driver-a",
    newDriverId: "driver-b",
    currentDriverOnline: false,
    newDriverOnline: true,
  });
  eq(blocked.ok, false, "post-pickup transfer blocked");
  if (!blocked.ok) {
    eq(
      blocked.reason,
      "not_transferable_status",
      "block reason is not_transferable_status"
    );
  }
}

{
  const blocked = evaluateTransferEligibility({
    deliveryStatus: "arrived_at_store",
    currentDriverId: "driver-a",
    newDriverId: "driver-a",
    currentDriverOnline: false,
    newDriverOnline: true,
  });
  eq(blocked.ok, false, "same-driver transfer blocked");
  if (!blocked.ok) {
    eq(blocked.reason, "same_driver", "block reason is same_driver");
  }
}

// --- previous-driver stale card removal ---
eq(
  shouldRemoveDeliveryCard({
    viewerDriverId: "driver-a",
    oldDriverId: "driver-a",
    newDriverId: "driver-b",
  }),
  true,
  "previous driver removes card after reassignment"
);

eq(
  shouldRemoveDeliveryCard({
    viewerDriverId: "driver-b",
    oldDriverId: "driver-a",
    newDriverId: "driver-b",
  }),
  false,
  "new driver keeps card after reassignment"
);

eq(
  shouldRemoveDeliveryCard({
    viewerDriverId: "driver-a",
    oldDriverId: "driver-a",
    deleted: true,
  }),
  true,
  "previous driver removes card on DELETE (transfer)"
);

eq(
  shouldRemoveDeliveryCard({
    viewerDriverId: "driver-b",
    oldDriverId: "driver-a",
    deleted: true,
  }),
  false,
  "unrelated driver ignores DELETE for previous delivery"
);

{
  const list = [
    { orderId: "ord-1" },
    { orderId: "ord-2" },
    { orderId: "ord-3" },
  ];
  const next = removeDeliveryFromList(list, "ord-2");
  eq(next.length, 2, "list drops transferred order");
  eq(
    next.some((d) => d.orderId === "ord-2"),
    false,
    "transferred order id absent from list"
  );
  eq(
    next.some((d) => d.orderId === "ord-1"),
    true,
    "other orders remain"
  );
}

// --- RPC error mapping ---
eq(parseTransferRpcErrorCode("driver_changed: detail"), "driver_changed", "parses RPC error code");
eq(
  mapTransferRpcError("proof_exists", "en").includes("proof"),
  true,
  "proof_exists maps to English proof message"
);
eq(
  mapTransferRpcError("driver_changed", "ar").includes("تغيّرت"),
  true,
  "driver_changed maps to Arabic stale-state message"
);
eq(
  mapTransferRpcError("not_authorized", "en") !==
    mapTransferRpcError("not_authorized", "ar"),
  true,
  "not_authorized locale messages differ"
);
eq(TRANSFER_RPC_ERROR_CODES.includes("proof_exists"), true, "proof_exists is a known RPC code");

// --- migration grant hardening ---
{
  const migrationSql = readFileSync(
    resolve(__dirname, "../supabase/migrations/00024_transfer_delivery_atomic.sql"),
    "utf8"
  );
  const normalized = migrationSql.replace(/\s+/g, " ");
  eq(
    normalized.includes(
      "REVOKE ALL ON FUNCTION public.transfer_delivery_atomic( uuid, uuid, uuid, uuid, text ) FROM PUBLIC"
    ),
    true,
    "migration revokes PUBLIC execute on transfer_delivery_atomic"
  );
  eq(
    normalized.includes(
      "REVOKE ALL ON FUNCTION public.transfer_delivery_atomic( uuid, uuid, uuid, uuid, text ) FROM anon"
    ),
    true,
    "migration revokes anon execute on transfer_delivery_atomic"
  );
  eq(
    normalized.includes(
      "GRANT EXECUTE ON FUNCTION public.transfer_delivery_atomic( uuid, uuid, uuid, uuid, text ) TO authenticated"
    ),
    true,
    "migration grants execute only to authenticated"
  );
}

// --- unknown RPC errors stay generic ---
{
  const rawPgError =
    "23505: duplicate key value violates unique constraint deliveries_pkey";
  const safeEn = mapTransferRpcError(rawPgError, "en");
  const safeAr = mapTransferRpcError(rawPgError, "ar");
  eq(safeEn.includes("duplicate key"), false, "unknown RPC error hides PostgreSQL detail (en)");
  eq(safeAr.includes("duplicate key"), false, "unknown RPC error hides PostgreSQL detail (ar)");
  eq(
    safeEn,
    "Could not transfer the delivery. Please try again.",
    "unknown RPC error maps to English safe message"
  );
  eq(
    safeAr,
    "تعذر نقل التوصيل. يرجى المحاولة مرة أخرى.",
    "unknown RPC error maps to Arabic safe message"
  );
  eq(
    isKnownTransferRpcErrorCode("driver_changed"),
    true,
    "driver_changed remains a known RPC code"
  );
  eq(
    isKnownTransferRpcErrorCode("23505"),
    false,
    "PostgreSQL SQLSTATE is not treated as a known RPC code"
  );
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
