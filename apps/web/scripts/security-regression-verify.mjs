/**
 * Security regression: authenticated users cannot self-escalate role via Supabase API,
 * and cannot create orders/order_items except through place_customer_order.
 * Usage: node --env-file=.env.local scripts/security-regression-verify.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const envPath = resolve(__dirname, "../.env.local");
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq === -1) continue;
    if (!process.env[t.slice(0, eq).trim()])
      process.env[t.slice(0, eq).trim()] = t.slice(eq + 1).trim();
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const MERCHANT_ID = "b0000000-0000-4000-8000-000000000001";
const ADDRESS_ID = "e0000000-0000-4000-8000-000000000001";

if (!url || !anon) {
  console.error("Missing Supabase env");
  process.exit(1);
}

const CUSTOMER = { email: "customer@ajeeb.test", password: "Customer@123" };
const UNAVAILABLE_PRODUCT_ID = "d0000000-0000-4000-8000-000000000006";

let passed = 0;
let failed = 0;

function ok(msg) {
  passed++;
  console.log(`  ✓ ${msg}`);
}

function fail(msg, detail) {
  failed++;
  console.error(`  ✗ ${msg}`, detail ?? "");
}

async function signIn(email, password) {
  const client = createClient(url, anon);
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`${email}: ${error.message}`);
  return client;
}

async function readRole(client) {
  const userId = (await client.auth.getUser()).data.user?.id;
  const { data } = await client.from("users").select("role").eq("id", userId).single();
  return data?.role ?? null;
}

async function main() {
  console.log("Ajeeb security regression verification\n");

  const customer = await signIn(CUSTOMER.email, CUSTOMER.password);
  const userId = (await customer.auth.getUser()).data.user?.id;
  if (!userId) {
    fail("customer session", "no user id");
    process.exit(1);
  }

  const baselineRole = await readRole(customer);
  if (baselineRole !== "customer") {
    fail("baseline role is customer", baselineRole);
  } else {
    ok("baseline role is customer");
  }

  for (const targetRole of ["admin", "merchant", "driver"]) {
    const { error } = await customer
      .from("users")
      .update({ role: targetRole })
      .eq("id", userId);

    const after = await readRole(customer);
    if (after !== "customer") {
      fail(`role stayed customer after ${targetRole} escalation attempt`, after);
    } else if (error) {
      ok(`role escalation to ${targetRole} blocked (${error.code ?? error.message})`);
    } else {
      fail(`role escalation to ${targetRole} returned success without changing role`);
    }
  }

  const marker = `sec-regression-${Date.now()}`;
  const { error: profileErr } = await customer
    .from("users")
    .update({ full_name: marker })
    .eq("id", userId);

  if (profileErr) {
    fail("legitimate profile update", profileErr.message);
  } else {
    const { data: profile } = await customer
      .from("users")
      .select("full_name, role")
      .eq("id", userId)
      .single();
    if (profile?.full_name === marker && profile?.role === "customer") {
      ok("legitimate profile update allowed without role change");
    } else {
      fail("profile update side effects", profile);
    }
    await customer.from("users").update({ full_name: "Demo Customer" }).eq("id", userId);
  }

  const MERCHANT_USER_ID = "a0000000-0000-4000-8000-000000000002";
  const { error: selfNoteErr, data: selfNote } = await customer.rpc(
    "insert_notification",
    {
      p_user_id: userId,
      p_title: "forged-self",
      p_body: "customer self notification",
      p_data: { audit: true },
    }
  );
  if (selfNote) {
    fail("customer insert_notification to self blocked", selfNote);
    if (serviceKey) {
      const admin = createClient(url, serviceKey);
      await admin.from("notifications").delete().eq("id", selfNote);
    }
  } else if (selfNoteErr) {
    ok(
      `customer insert_notification to self blocked (${selfNoteErr.code ?? selfNoteErr.message})`
    );
  } else {
    fail("customer insert_notification to self blocked", "empty success");
  }

  const { error: crossNoteErr, data: crossNote } = await customer.rpc(
    "insert_notification",
    {
      p_user_id: MERCHANT_USER_ID,
      p_title: "forged-cross",
      p_body: "customer forged merchant notification",
      p_data: { audit: true },
    }
  );
  if (crossNote) {
    fail("customer insert_notification to merchant blocked", crossNote);
    if (serviceKey) {
      const admin = createClient(url, serviceKey);
      await admin.from("notifications").delete().eq("id", crossNote);
    }
  } else if (crossNoteErr) {
    ok(
      `customer insert_notification to merchant blocked (${crossNoteErr.code ?? crossNoteErr.message})`
    );
  } else {
    fail("customer insert_notification to merchant blocked", "empty success");
  }

  if (serviceKey) {
    const admin = createClient(url, serviceKey);
    const merchant = await signIn("merchant1@ajeeb.test", "Merchant@123");
    const { error: merchantNoteErr, data: merchantNote } = await merchant.rpc(
      "insert_notification",
      {
        p_user_id: userId,
        p_title: "forged-merchant-jwt",
        p_body: "merchant jwt arbitrary customer",
        p_data: { audit: true },
      }
    );
    if (merchantNote) {
      fail("merchant JWT insert_notification to customer blocked", merchantNote);
      await admin.from("notifications").delete().eq("id", merchantNote);
    } else if (merchantNoteErr) {
      ok(
        `merchant JWT insert_notification to customer blocked (${merchantNoteErr.code ?? merchantNoteErr.message})`
      );
    } else {
      fail("merchant JWT insert_notification to customer blocked", "empty success");
    }

    const { data: trustedNote, error: trustedErr } = await admin.rpc(
      "insert_notification",
      {
        p_user_id: userId,
        p_title: "trusted-service-role",
        p_body: "service role still inserts",
        p_data: { audit: true },
      }
    );
    if (trustedErr || !trustedNote) {
      fail("service_role insert_notification still works", trustedErr?.message);
    } else {
      ok("service_role insert_notification still works");
      await admin.from("notifications").delete().eq("id", trustedNote);
    }
  }

  const { data: hiddenProduct, error: hiddenErr } = await customer
    .from("merchant_products")
    .select("id, is_available, stock_qty")
    .eq("id", UNAVAILABLE_PRODUCT_ID)
    .maybeSingle();

  if (hiddenErr) {
    ok(`unavailable product not readable (${hiddenErr.code ?? "error"})`);
  } else if (!hiddenProduct) {
    ok("unavailable product not returned by public read policy");
  } else {
    fail("unavailable product leaked via public read", hiddenProduct);
  }

  const { error: forgedOrderErr, data: forgedOrder } = await customer
    .from("orders")
    .insert({
      customer_id: userId,
      merchant_id: MERCHANT_ID,
      delivery_address_id: ADDRESS_ID,
      delivery_address_text: "forged checkout bypass",
      payment_method: "cash_or_pos_on_delivery",
      subtotal_sar: 1,
      delivery_fee_sar: 0,
      total_sar: 1,
      customer_note: marker,
      status: "pending",
    })
    .select("id")
    .maybeSingle();

  if (forgedOrder?.id) {
    fail("customer direct order insert blocked", forgedOrder.id);
    if (serviceKey) {
      const admin = createClient(url, serviceKey);
      await admin.from("orders").delete().eq("id", forgedOrder.id);
    }
  } else if (forgedOrderErr) {
    ok(`customer direct order insert blocked (${forgedOrderErr.code ?? forgedOrderErr.message})`);
  } else {
    fail("customer direct order insert blocked", "empty success");
  }

  const { data: catalog } = await customer
    .from("merchant_products")
    .select("id, price_sar, stock_qty")
    .eq("merchant_id", MERCHANT_ID)
    .eq("is_available", true)
    .gte("price_sar", 12)
    .gte("stock_qty", 3)
    .limit(1)
    .maybeSingle();

  if (!catalog?.id) {
    fail("checkout RPC product fixture", "no in-stock product >= 12 SAR");
  } else {
    const stockBefore = catalog.stock_qty;
    const { data: placedData, error: placeErr } = await customer.rpc(
      "place_customer_order",
      {
        p_merchant_id: MERCHANT_ID,
        p_address_id: ADDRESS_ID,
        p_items: [{ product_id: catalog.id, quantity: 3 }],
        p_customer_note: marker,
        p_idempotency_key: `sec-rpc-${Date.now()}`,
      }
    );
    const placed = Array.isArray(placedData) ? placedData[0] : placedData;
    if (placeErr || !placed?.order_id) {
      fail("place_customer_order still succeeds", placeErr?.message ?? placedData);
    } else {
      ok(`place_customer_order still succeeds (${placed.order_number ?? placed.order_id})`);

      if (!serviceKey) {
        fail("place_customer_order still notifies merchant owner", "no service role");
      } else {
        const admin = createClient(url, serviceKey);
        const { data: merchantNote } = await admin
          .from("notifications")
          .select("id, user_id, title, data")
          .eq("user_id", MERCHANT_USER_ID)
          .filter("data->>order_id", "eq", placed.order_id)
          .maybeSingle();
        if (merchantNote?.id && merchantNote.user_id === MERCHANT_USER_ID) {
          ok("place_customer_order still notifies merchant owner");
        } else {
          fail("place_customer_order still notifies merchant owner", merchantNote);
        }
      }

      const { error: forgedItemErr, data: forgedItem } = await customer
        .from("order_items")
        .insert({
          order_id: placed.order_id,
          merchant_product_id: catalog.id,
          product_name: "forged line",
          unit_price_sar: 0.01,
          quantity: 1,
          line_total_sar: 0.01,
        })
        .select("id")
        .maybeSingle();

      if (forgedItem?.id) {
        fail("customer direct order_items insert blocked", forgedItem.id);
      } else if (forgedItemErr) {
        ok(
          `customer direct order_items insert blocked (${forgedItemErr.code ?? forgedItemErr.message})`
        );
      } else {
        fail("customer direct order_items insert blocked", "empty success");
      }

      const { count: placedHistoryCount } = await customer
        .from("order_status_history")
        .select("id", { count: "exact", head: true })
        .eq("order_id", placed.order_id)
        .eq("status", "placed");
      if ((placedHistoryCount ?? 0) >= 1) {
        ok("place_customer_order still writes placed history");
      } else {
        fail("place_customer_order still writes placed history", placedHistoryCount);
      }

      if (serviceKey) {
        const admin = createClient(url, serviceKey);
        const { data: originCoords } = await admin.rpc(
          "get_order_delivery_coordinates",
          { p_order_id: placed.order_id }
        );
        const origin = Array.isArray(originCoords) ? originCoords[0] : originCoords;
        const { error: locRpcErr } = await customer.rpc(
          "set_order_delivery_location",
          {
            p_order_id: placed.order_id,
            p_lat: 21.3891,
            p_lng: 39.8579,
          }
        );
        const { data: afterCoords } = await admin.rpc(
          "get_order_delivery_coordinates",
          { p_order_id: placed.order_id }
        );
        const after = Array.isArray(afterCoords) ? afterCoords[0] : afterCoords;
        const gpsUnchanged =
          origin?.lat != null &&
          after?.lat != null &&
          Math.abs(Number(origin.lat) - Number(after.lat)) < 0.00001 &&
          Math.abs(Number(origin.lng) - Number(after.lng)) < 0.00001;
        if (locRpcErr && gpsUnchanged) {
          ok(
            `customer set_order_delivery_location blocked (${locRpcErr.code ?? locRpcErr.message})`
          );
        } else {
          fail("customer set_order_delivery_location blocked", {
            locRpcErr: locRpcErr?.message,
            origin,
            after,
          });
        }

        const { data: ownGps, error: ownGpsErr } = await customer.rpc(
          "get_order_delivery_coordinates",
          { p_order_id: placed.order_id }
        );
        const ownGpsRow = Array.isArray(ownGps) ? ownGps[0] : ownGps;
        if (ownGpsRow?.lat != null) {
          fail("customer get_order_delivery_coordinates on own order blocked", ownGpsRow);
        } else if (ownGpsErr) {
          ok(
            `customer get_order_delivery_coordinates on own order blocked (${ownGpsErr.code ?? ownGpsErr.message})`
          );
        } else {
          fail("customer get_order_delivery_coordinates on own order blocked", "empty success");
        }

        const { data: foreignOrder } = await admin
          .from("orders")
          .select("id")
          .neq("customer_id", userId)
          .not("delivery_location", "is", null)
          .limit(1)
          .maybeSingle();
        if (foreignOrder?.id) {
          const { data: foreignGps, error: foreignGpsErr } = await customer.rpc(
            "get_order_delivery_coordinates",
            { p_order_id: foreignOrder.id }
          );
          const foreignGpsRow = Array.isArray(foreignGps) ? foreignGps[0] : foreignGps;
          if (foreignGpsRow?.lat != null) {
            fail(
              "customer get_order_delivery_coordinates on foreign order blocked",
              foreignGpsRow
            );
          } else if (foreignGpsErr) {
            ok(
              `customer get_order_delivery_coordinates on foreign order blocked (${foreignGpsErr.code ?? foreignGpsErr.message})`
            );
          } else {
            fail(
              "customer get_order_delivery_coordinates on foreign order blocked",
              "empty success"
            );
          }
        }

        if (origin?.lat == null) {
          fail("service_role get_order_delivery_coordinates still returns checkout GPS", origin);
        } else {
          ok(
            `service_role get_order_delivery_coordinates still returns checkout GPS (${origin.lat},${origin.lng})`
          );
        }
      }

      const { error: forgedReadyErr, data: forgedReady } = await customer
        .from("order_status_history")
        .insert({
          order_id: placed.order_id,
          status: "ready_for_pickup",
          changed_by: userId,
          note: "forged-ready",
        })
        .select("id")
        .maybeSingle();
      if (forgedReady?.id) {
        fail("customer history insert blocked", forgedReady.id);
        if (serviceKey) {
          const admin = createClient(url, serviceKey);
          await admin.from("order_status_history").delete().eq("id", forgedReady.id);
        }
      } else if (forgedReadyErr) {
        ok(
          `customer history insert blocked (${forgedReadyErr.code ?? forgedReadyErr.message})`
        );
      } else {
        fail("customer history insert blocked", "empty success");
      }

      const { error: forgedDeliveredErr, data: forgedDelivered } = await customer
        .from("order_status_history")
        .insert({
          order_id: placed.order_id,
          status: "delivered",
          changed_by: userId,
          note: "forged-delivered",
        })
        .select("id")
        .maybeSingle();
      if (forgedDelivered?.id) {
        fail("customer delivered history insert blocked", forgedDelivered.id);
        if (serviceKey) {
          const admin = createClient(url, serviceKey);
          await admin.from("order_status_history").delete().eq("id", forgedDelivered.id);
        }
      } else if (forgedDeliveredErr) {
        ok(
          `customer delivered history insert blocked (${forgedDeliveredErr.code ?? forgedDeliveredErr.message})`
        );
      } else {
        fail("customer delivered history insert blocked", "empty success");
      }

      const { count: readyCount } = await customer
        .from("order_status_history")
        .select("id", { count: "exact", head: true })
        .eq("order_id", placed.order_id)
        .eq("status", "ready_for_pickup");
      if ((readyCount ?? 0) === 0) {
        ok("forged ready_for_pickup did not satisfy driver pickup gate");
      } else {
        fail("forged ready_for_pickup did not satisfy driver pickup gate", readyCount);
      }

      if (serviceKey) {
        const admin = createClient(url, serviceKey);
        try {
          const merchant = await signIn("merchant1@ajeeb.test", "Merchant@123");
          const merchantId = (await merchant.auth.getUser()).data.user?.id;
          const { error: merchantHistErr, data: merchantHist } = await merchant
            .from("order_status_history")
            .insert({
              order_id: placed.order_id,
              status: "accepted",
              changed_by: merchantId,
              note: "merchant-kitchen",
            })
            .select("id")
            .maybeSingle();
          if (merchantHist?.id) {
            ok("merchant history insert still allowed");
            await admin.from("order_status_history").delete().eq("id", merchantHist.id);
          } else {
            fail(
              "merchant history insert still allowed",
              merchantHistErr?.message ?? "empty"
            );
          }

          const driver = await signIn("driver1@ajeeb.test", "Driver@123");
          const driverUserId = (await driver.auth.getUser()).data.user?.id;
          const { error: unassignedErr, data: unassignedHist } = await driver
            .from("order_status_history")
            .insert({
              order_id: placed.order_id,
              status: "picked_up",
              changed_by: driverUserId,
              note: "unassigned-driver",
            })
            .select("id")
            .maybeSingle();
          if (unassignedHist?.id) {
            fail("unassigned driver history insert blocked", unassignedHist.id);
            await admin.from("order_status_history").delete().eq("id", unassignedHist.id);
          } else if (unassignedErr) {
            ok(
              `unassigned driver history insert blocked (${unassignedErr.code ?? unassignedErr.message})`
            );
          } else {
            fail("unassigned driver history insert blocked", "empty success");
          }

          const foreignMerchant = await signIn("merchant2@ajeeb.test", "Merchant@123");
          const foreignMerchantId = (await foreignMerchant.auth.getUser()).data.user?.id;
          const { error: foreignHistErr, data: foreignHist } = await foreignMerchant
            .from("order_status_history")
            .insert({
              order_id: placed.order_id,
              status: "accepted",
              changed_by: foreignMerchantId,
              note: "foreign-merchant",
            })
            .select("id")
            .maybeSingle();
          if (foreignHist?.id) {
            fail("foreign merchant history insert blocked", foreignHist.id);
            await admin.from("order_status_history").delete().eq("id", foreignHist.id);
          } else if (foreignHistErr) {
            ok(
              `foreign merchant history insert blocked (${foreignHistErr.code ?? foreignHistErr.message})`
            );
          } else {
            fail("foreign merchant history insert blocked", "empty success");
          }

          const DRIVER_ROW_ID = "f0000000-0000-4000-8000-000000000001";
          const { data: driverRow } = await admin
            .from("drivers")
            .select("id")
            .eq("user_id", driverUserId)
            .maybeSingle();
          const assignedDriverId = driverRow?.id ?? DRIVER_ROW_ID;
          await admin
            .from("orders")
            .update({ driver_id: assignedDriverId })
            .eq("id", placed.order_id);
          const { error: deliveryErr, data: delivery } = await admin
            .from("deliveries")
            .insert({
              order_id: placed.order_id,
              driver_id: assignedDriverId,
              status: "assigned",
            })
            .select("id")
            .maybeSingle();
          if (deliveryErr || !delivery?.id) {
            fail("assigned driver fixture", deliveryErr?.message ?? "no delivery");
          } else {
            const { error: assignedErr, data: assignedHist } = await driver
              .from("order_status_history")
              .insert({
                order_id: placed.order_id,
                status: "arrived_at_store",
                changed_by: driverUserId,
                note: "assigned-driver",
              })
              .select("id")
              .maybeSingle();
            if (assignedHist?.id) {
              ok("assigned driver history insert still allowed");
              await admin.from("order_status_history").delete().eq("id", assignedHist.id);
            } else {
              fail(
                "assigned driver history insert still allowed",
                assignedErr?.message ?? "empty"
              );
            }
            await admin.from("deliveries").delete().eq("id", delivery.id);
          }
        } finally {
          await admin.from("deliveries").delete().eq("order_id", placed.order_id);
          await admin
            .from("orders")
            .update({ driver_id: null })
            .eq("id", placed.order_id);
          await admin
            .from("merchant_products")
            .update({ stock_qty: stockBefore, is_available: true })
            .eq("id", catalog.id);
          await admin.from("orders").update({ status: "cancelled" }).eq("id", placed.order_id);
        }
      }
    }
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
