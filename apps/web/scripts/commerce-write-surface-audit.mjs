/**
 * Forensic customer write-surface attacks against the live DB.
 * Does not implement a fix. Cleans up rows it inserts.
 * Usage: node --env-file=.env.local scripts/commerce-write-surface-audit.mjs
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
    if (!process.env[t.slice(0, eq).trim()]) {
      process.env[t.slice(0, eq).trim()] = t.slice(eq + 1).trim();
    }
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const MERCHANT_ID = "b0000000-0000-4000-8000-000000000001";
const ADDRESS_ID = "e0000000-0000-4000-8000-000000000001";
const FOREIGN_ADDRESS = "e0000000-0000-4000-8000-000000000099";

if (!url || !anon || !serviceKey) {
  console.error("Missing Supabase env");
  process.exit(1);
}

function result(name, ok, detail) {
  console.log(`${ok ? "CONFIRMED" : "BLOCKED "}  ${name}${detail ? `  → ${detail}` : ""}`);
  return { name, ok, detail };
}

async function main() {
  const findings = [];
  const customer = createClient(url, anon);
  const { error: authErr } = await customer.auth.signInWithPassword({
    email: "customer@ajeeb.test",
    password: "Customer@123",
  });
  if (authErr) throw authErr;
  const userId = (await customer.auth.getUser()).data.user?.id;
  const admin = createClient(url, serviceKey);

  const { data: catalog } = await customer
    .from("merchant_products")
    .select("id, stock_qty")
    .eq("merchant_id", MERCHANT_ID)
    .eq("is_available", true)
    .gte("price_sar", 12)
    .gte("stock_qty", 2)
    .limit(1)
    .maybeSingle();
  if (!catalog?.id) throw new Error("no catalog fixture");

  const stockBefore = catalog.stock_qty;
  const { data: placedData, error: placeErr } = await customer.rpc(
    "place_customer_order",
    {
      p_merchant_id: MERCHANT_ID,
      p_address_id: ADDRESS_ID,
      p_items: [{ product_id: catalog.id, quantity: 1 }],
      p_customer_note: "write-surface-audit",
      p_idempotency_key: `audit-${Date.now()}`,
    }
  );
  const placed = Array.isArray(placedData) ? placedData[0] : placedData;
  if (placeErr || !placed?.order_id) throw new Error(placeErr?.message ?? "place failed");
  const orderId = placed.order_id;
  const cleanupHistory = [];
  const cleanupNotes = [];

  const { data: beforeOrder } = await admin
    .from("orders")
    .select(
      "id, status, total_sar, subtotal_sar, delivery_fee_sar, merchant_id, customer_id, delivery_address_id, idempotency_key, checkout_fingerprint, payment_method"
    )
    .eq("id", orderId)
    .single();

  // 1. Direct orders UPDATE money / identity
  const { error: moneyErr, data: moneyData } = await customer
    .from("orders")
    .update({ total_sar: 0.01, subtotal_sar: 0.01, delivery_fee_sar: 0 })
    .eq("id", orderId)
    .select("id, total_sar")
    .maybeSingle();
  findings.push(
    result(
      "customer UPDATE orders money fields",
      Boolean(moneyData?.id),
      moneyData?.id
        ? `total now ${moneyData.total_sar}`
        : `${moneyErr?.code ?? "no row"} ${moneyErr?.message ?? ""}`.trim()
    )
  );

  const { error: statusErr, data: statusData } = await customer
    .from("orders")
    .update({ status: "delivered" })
    .eq("id", orderId)
    .select("id, status")
    .maybeSingle();
  findings.push(
    result(
      "customer UPDATE orders.status to delivered",
      Boolean(statusData?.id),
      statusData?.status ?? `${statusErr?.code ?? "no row"}`
    )
  );

  const { error: identErr, data: identData } = await customer
    .from("orders")
    .update({ merchant_id: "b04dcbc2-61d9-4097-beba-b5492ba0bdbe" })
    .eq("id", orderId)
    .select("id, merchant_id")
    .maybeSingle();
  findings.push(
    result(
      "customer UPDATE orders.merchant_id",
      Boolean(identData?.id),
      identData?.merchant_id ?? `${identErr?.code ?? "no row"}`
    )
  );

  const { error: delOrderErr, data: delOrderData } = await customer
    .from("orders")
    .delete()
    .eq("id", orderId)
    .select("id")
    .maybeSingle();
  findings.push(
    result(
      "customer DELETE own order",
      Boolean(delOrderData?.id),
      delOrderData?.id ?? `${delOrderErr?.code ?? "no row"}`
    )
  );

  // 2. order_items mutation
  const { data: line } = await admin
    .from("order_items")
    .select("id, unit_price_sar, quantity")
    .eq("order_id", orderId)
    .limit(1)
    .maybeSingle();
  if (line?.id) {
    const { error: lineErr, data: lineData } = await customer
      .from("order_items")
      .update({ unit_price_sar: 0.01, quantity: 99, line_total_sar: 0.01 })
      .eq("id", line.id)
      .select("id, unit_price_sar, quantity")
      .maybeSingle();
    findings.push(
      result(
        "customer UPDATE order_items price/qty",
        Boolean(lineData?.id),
        lineData
          ? `price=${lineData.unit_price_sar} qty=${lineData.quantity}`
          : `${lineErr?.code ?? "no row"}`
      )
    );
    const { error: lineDelErr, data: lineDel } = await customer
      .from("order_items")
      .delete()
      .eq("id", line.id)
      .select("id")
      .maybeSingle();
    findings.push(
      result(
        "customer DELETE order_items",
        Boolean(lineDel?.id),
        lineDel?.id ?? `${lineDelErr?.code ?? "no row"}`
      )
    );
  }

  // 3. order_status_history INSERT (own order)
  const { error: histErr, data: histRow } = await customer
    .from("order_status_history")
    .insert({
      order_id: orderId,
      status: "ready_for_pickup",
      changed_by: userId,
      note: "forged-ready-audit",
    })
    .select("id, status")
    .maybeSingle();
  findings.push(
    result(
      "customer INSERT order_status_history ready_for_pickup",
      Boolean(histRow?.id),
      histRow?.id ?? `${histErr?.code} ${histErr?.message}`
    )
  );
  if (histRow?.id) cleanupHistory.push(histRow.id);

  const { error: deliveredErr, data: deliveredRow } = await customer
    .from("order_status_history")
    .insert({
      order_id: orderId,
      status: "delivered",
      changed_by: userId,
      note: "forged-delivered-audit",
    })
    .select("id, status")
    .maybeSingle();
  findings.push(
    result(
      "customer INSERT order_status_history delivered",
      Boolean(deliveredRow?.id),
      deliveredRow?.id ?? `${deliveredErr?.code} ${deliveredErr?.message}`
    )
  );
  if (deliveredRow?.id) cleanupHistory.push(deliveredRow.id);

  const { data: afterOrder } = await admin
    .from("orders")
    .select("status, total_sar")
    .eq("id", orderId)
    .single();
  findings.push(
    result(
      "forged history did NOT change orders.status (authority leak if history is trusted)",
      afterOrder?.status === beforeOrder.status &&
        Number(afterOrder?.total_sar) === Number(beforeOrder.total_sar),
      `status=${afterOrder?.status} total=${afterOrder?.total_sar}`
    )
  );

  const { count: readyCount } = await admin
    .from("order_status_history")
    .select("id", { count: "exact", head: true })
    .eq("order_id", orderId)
    .eq("status", "ready_for_pickup");
  findings.push(
    result(
      "driver pickup gate would treat order as merchant-ready",
      (readyCount ?? 0) > 0 && afterOrder?.status !== "ready_for_pickup",
      `readyCount=${readyCount} orders.status=${afterOrder?.status}`
    )
  );

  // 4. history UPDATE/DELETE
  if (histRow?.id) {
    const { error: histUpdErr, data: histUpd } = await customer
      .from("order_status_history")
      .update({ note: "tampered" })
      .eq("id", histRow.id)
      .select("id")
      .maybeSingle();
    findings.push(
      result(
        "customer UPDATE order_status_history",
        Boolean(histUpd?.id),
        histUpd?.id ?? `${histUpdErr?.code ?? "no row"}`
      )
    );
    const { error: histDelErr, data: histDel } = await customer
      .from("order_status_history")
      .delete()
      .eq("id", histRow.id)
      .select("id")
      .maybeSingle();
    findings.push(
      result(
        "customer DELETE order_status_history",
        Boolean(histDel?.id),
        histDel?.id ?? `${histDelErr?.code ?? "no row"}`
      )
    );
  }

  // 5. Cross-customer history: another customer's order if any
  const { data: foreignOrder } = await admin
    .from("orders")
    .select("id, customer_id")
    .neq("customer_id", userId)
    .limit(1)
    .maybeSingle();
  if (foreignOrder?.id) {
    const { error: xHistErr, data: xHist } = await customer
      .from("order_status_history")
      .insert({
        order_id: foreignOrder.id,
        status: "cancelled",
        changed_by: userId,
        note: "cross-customer-history",
      })
      .select("id")
      .maybeSingle();
    findings.push(
      result(
        "customer INSERT history on another customer's order",
        Boolean(xHist?.id),
        xHist?.id ?? `${xHistErr?.code ?? "no row"}`
      )
    );
    if (xHist?.id) cleanupHistory.push(xHist.id);

    const { data: xCoords, error: xCoordErr } = await customer.rpc(
      "get_order_delivery_coordinates",
      { p_order_id: foreignOrder.id }
    );
    const coordRow = Array.isArray(xCoords) ? xCoords[0] : xCoords;
    findings.push(
      result(
        "customer get_order_delivery_coordinates on foreign order",
        Boolean(coordRow && coordRow.lat != null),
        coordRow?.lat != null
          ? `lat=${coordRow.lat} lng=${coordRow.lng}`
          : `${xCoordErr?.message ?? "empty"}`
      )
    );
  } else {
    findings.push(
      result(
        "customer INSERT history on another customer's order",
        false,
        "NO foreign customer order in DB (not exercised)"
      )
    );
  }

  // 6. insert_notification to merchant owner
  const { data: merchant } = await admin
    .from("merchants")
    .select("owner_user_id")
    .eq("id", MERCHANT_ID)
    .single();
  if (merchant?.owner_user_id && merchant.owner_user_id !== userId) {
    const { data: noteId, error: noteErr } = await customer.rpc(
      "insert_notification",
      {
        p_user_id: merchant.owner_user_id,
        p_title: "forged-audit",
        p_body: "customer forged merchant notification",
        p_data: { audit: true },
      }
    );
    findings.push(
      result(
        "customer insert_notification to merchant owner",
        Boolean(noteId) && !noteErr,
        noteId ?? noteErr?.message
      )
    );
    if (noteId) cleanupNotes.push(noteId);
  }

  // 7. set_order_delivery_location on own order (post-placement GPS)
  const { error: locErr } = await customer.rpc("set_order_delivery_location", {
    p_order_id: orderId,
    p_lat: 21.3891,
    p_lng: 39.8579,
  });
  const { data: locAfter } = await admin.rpc("get_order_delivery_coordinates", {
    p_order_id: orderId,
  });
  const locRow = Array.isArray(locAfter) ? locAfter[0] : locAfter;
  const moved =
    !locErr && locRow && Math.abs(Number(locRow.lat) - 21.3891) < 0.001;
  findings.push(
    result(
      "customer set_order_delivery_location after placement",
      Boolean(moved),
      locErr?.message ?? `lat=${locRow?.lat} lng=${locRow?.lng}`
    )
  );

  // 8. merchant_products stock
  const { error: stockErr, data: stockData } = await customer
    .from("merchant_products")
    .update({ stock_qty: 0, price_sar: 0.01 })
    .eq("id", catalog.id)
    .select("id")
    .maybeSingle();
  findings.push(
    result(
      "customer UPDATE merchant_products stock/price",
      Boolean(stockData?.id),
      stockData?.id ?? `${stockErr?.code ?? "no row"}`
    )
  );

  // 9. address ownership steal
  const { error: addrErr, data: addrData } = await customer
    .from("customer_addresses")
    .update({ user_id: "00000000-0000-4000-8000-000000000099" })
    .eq("id", ADDRESS_ID)
    .select("id, user_id")
    .maybeSingle();
  findings.push(
    result(
      "customer reassign own address user_id",
      Boolean(addrData?.id) && addrData.user_id !== userId,
      addrData?.user_id ?? `${addrErr?.code ?? "no row"}`
    )
  );

  const { error: addrInsErr, data: addrIns } = await customer
    .from("customer_addresses")
    .insert({
      user_id: "00000000-0000-4000-8000-000000000099",
      label: "steal",
      address_line: "x",
      city: "Riyadh",
    })
    .select("id")
    .maybeSingle();
  findings.push(
    result(
      "customer INSERT address for another user_id",
      Boolean(addrIns?.id),
      addrIns?.id ?? `${addrInsErr?.code ?? addrInsErr?.message ?? "no row"}`
    )
  );
  if (addrIns?.id) {
    await admin.from("customer_addresses").delete().eq("id", addrIns.id);
  }

  // 10. notifications UPDATE user_id
  const { data: ownNote } = await admin
    .from("notifications")
    .select("id, user_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();
  if (ownNote?.id && merchant?.owner_user_id) {
    const { error: nErr, data: nData } = await customer
      .from("notifications")
      .update({ user_id: merchant.owner_user_id, title: "hijack" })
      .eq("id", ownNote.id)
      .select("id, user_id")
      .maybeSingle();
    findings.push(
      result(
        "customer UPDATE notifications.user_id to merchant",
        Boolean(nData?.id) && nData.user_id === merchant.owner_user_id,
        nData?.user_id ?? `${nErr?.code ?? "no row"}`
      )
    );
    if (nData?.id) {
      await admin
        .from("notifications")
        .update({ user_id: userId })
        .eq("id", ownNote.id);
    }
  }

  // cleanup
  if (cleanupHistory.length) {
    await admin.from("order_status_history").delete().in("id", cleanupHistory);
  }
  if (cleanupNotes.length) {
    await admin.from("notifications").delete().in("id", cleanupNotes);
  }
  await admin
    .from("merchant_products")
    .update({ stock_qty: stockBefore, is_available: true })
    .eq("id", catalog.id);
  await admin.from("orders").update({ status: "cancelled" }).eq("id", orderId);

  const confirmed = findings.filter((f) => f.ok && !f.name.includes("did NOT"));
  console.log("\n--- confirmed writable attacks ---");
  for (const f of confirmed) console.log(`  ${f.name}: ${f.detail}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
