/**
 * Pure driver record mapping guards.
 * Run: npx tsx scripts/driver-record-map-verify.ts
 */
import {
  enrichDriverRecord,
  isDriverRecord,
  type DriverRecord,
} from "../lib/drivers/record";

let passed = 0;
let failed = 0;

function ok(msg: string) {
  passed++;
  console.log(`  ✓ ${msg}`);
}

function fail(msg: string, detail?: unknown) {
  failed++;
  console.error(`  ✗ ${msg}`, detail ?? "");
}

const base: DriverRecord = {
  id: "f0000000-0000-4000-8000-000000000001",
  user_id: "a0000000-0000-4000-8000-000000000005",
  full_name: "Demo Driver",
  phone: "+966500000010",
  status: "active",
  is_available: true,
  unavailable_reason: null,
  manual_off_since: null,
};

function main() {
  console.log("Driver record mapping verification\n");

  if (isDriverRecord(base)) ok("valid driver record accepted");
  else fail("valid driver record accepted");

  if (!isDriverRecord(null)) ok("null rejected");
  else fail("null rejected");

  if (!isDriverRecord({ ...base, user_id: undefined }))
    ok("missing user_id rejected");
  else fail("missing user_id rejected");

  if (!isDriverRecord({ ...base, full_name: 1 }))
    ok("invalid full_name rejected");
  else fail("invalid full_name rejected");

  const enriched = enrichDriverRecord(base, 2, true);
  if (enriched.orders_in_hand === 2 && enriched.is_online === true)
    ok("enrichment preserves identity fields");
  else fail("enrichment preserves identity fields", enriched);

  const offline = enrichDriverRecord(
    {
      ...base,
      is_available: false,
      unavailable_reason: "break",
      manual_off_since: "2026-07-30T10:00:00.000Z",
    },
    0,
    false
  );
  if (
    offline.full_name === base.full_name &&
    offline.unavailable_reason === "break"
  )
    ok("nullable availability fields preserved");
  else fail("nullable availability fields preserved", offline);

  if (!isDriverRecord({ id: base.id, is_available: true }))
    ok("partial relation rejected");
  else fail("partial relation rejected");

  if (enrichDriverRecord(base, 0, false).orders_in_hand === 0)
    ok("empty workload allowed");
  else fail("empty workload allowed");

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main();
