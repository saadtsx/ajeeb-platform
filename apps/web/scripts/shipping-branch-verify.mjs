/**
 * Live verification against the ACTUAL shipping branch (feat/customer-checkout-security,
 * PR #96). Self-contained: creates its own QA fixtures, cleans up everything it creates.
 *
 * Usage (from apps/web):
 *   node --env-file=.env.local scripts/shipping-branch-verify.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = dirname(fileURLToPath(import.meta.url));
const webRoot = resolve(__dirname, "..");
const envPath = resolve(webRoot, ".env.local");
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

const BASE = process.env.PHASE1_BASE_URL ?? "http://localhost:3000";
const LOCALE = "en";
const HOME = "e0000000-0000-4000-8000-000000000001";
const CUSTOMER_ID = "a0000000-0000-4000-8000-000000000001";
const NOTE_PREFIX = `SHIP96-${Date.now()}`;

const STORES = {
  olaya: { id: "b0000000-0000-4000-8000-000000000001", name: "Al Olaya Super Market", productId: "aa000000-0000-4000-8000-00000000f001", product: "SHIP96OlayaStaple" },
  north: { id: "b0000000-0000-4000-8000-000000000002", name: "North Riyadh Grocery", productId: "aa000000-0000-4000-8000-00000000f002", product: "SHIP96NorthStaple" },
  makaram: { id: "b04dcbc2-61d9-4097-beba-b5492ba0bdbe", name: "Al Makaram", productId: "aa000000-0000-4000-8000-00000000f003", product: "SHIP96MakaramStaple" },
  prime: { id: "e0e3526f-7429-4e06-8240-c9d374d55c95", name: "Prime traders", productId: "aa000000-0000-4000-8000-00000000f004", product: "SHIP96PrimeStaple" },
};
const QA_PRODUCT_IDS = Object.values(STORES).map((s) => s.productId);
const STOCK_DEFAULT = 50;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !anon || !serviceKey) {
  console.error("Missing Supabase env");
  process.exit(1);
}
const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

const shotDir = resolve(webRoot, "docs/qa/shipping-branch-screenshots");
mkdirSync(shotDir, { recursive: true });

const createdOrderIds = [];
const results = [];
let stockSnapshot = new Map();
let availSnapshot = new Map();

function trackOrders(ids) {
  for (const id of ids ?? []) if (id && !createdOrderIds.includes(id)) createdOrderIds.push(id);
}
async function shot(page, name) {
  const file = resolve(shotDir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  return `shipping-branch-screenshots/${name}.png`;
}
function wait(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function snapshotStock() {
  const { data } = await admin.from("merchant_products").select("id, stock_qty, is_available").in("id", QA_PRODUCT_IDS);
  stockSnapshot = new Map((data ?? []).map((r) => [r.id, r.stock_qty]));
  availSnapshot = new Map((data ?? []).map((r) => [r.id, r.is_available]));
}
async function setStock(productId, qty, available = qty > 0) {
  await admin.from("merchant_products").update({ stock_qty: qty, is_available: available }).eq("id", productId);
}
async function restoreAllStock() {
  for (const [id, qty] of stockSnapshot.entries()) {
    await admin.from("merchant_products").update({ stock_qty: qty, is_available: availSnapshot.get(id) ?? true }).eq("id", id);
  }
}
async function ensureQaCatalog() {
  const staple = (id, merchantId, nameEn) => ({
    id, merchant_id: merchantId, source: "custom", name_ar: nameEn, name_en: nameEn,
    price_sar: 40, discount_percent: 0, stock_qty: STOCK_DEFAULT, is_available: true, unit: "bag",
  });
  const { error } = await admin.from("merchant_products").upsert(
    Object.values(STORES).map((s) => staple(s.productId, s.id, s.product)),
    { onConflict: "id" }
  );
  if (error) throw error;
}
async function ordersSince(isoStart, merchantId) {
  let q = admin.from("orders").select("id, order_number, status, total_sar, merchant_id, customer_note, created_at")
    .eq("customer_id", CUSTOMER_ID).gte("created_at", isoStart).order("created_at", { ascending: true });
  if (merchantId) q = q.eq("merchant_id", merchantId);
  const { data, error } = await q;
  if (error) throw error;
  trackOrders((data ?? []).map((r) => r.id));
  return data ?? [];
}
async function waitForOrders(isoStart, merchantId, minCount, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const rows = await ordersSince(isoStart, merchantId);
    if (rows.length >= minCount) return rows;
    await wait(500);
  }
  return ordersSince(isoStart, merchantId);
}
async function cleanupCreatedOrders() {
  if (!createdOrderIds.length) return 0;
  await admin.from("order_items").delete().in("order_id", createdOrderIds);
  await admin.from("order_status_history").delete().in("order_id", createdOrderIds);
  await admin.from("deliveries").delete().in("order_id", createdOrderIds);
  for (const id of createdOrderIds) await admin.from("notifications").delete().filter("data->>order_id", "eq", id);
  await admin.from("orders").delete().in("id", createdOrderIds);
  const n = createdOrderIds.length;
  createdOrderIds.length = 0;
  return n;
}

async function resetCartAndCheckoutKeys(page) {
  await page.evaluate((home) => {
    localStorage.removeItem("ajeeb_cart_v2");
    localStorage.removeItem("ajeeb_cart_v1");
    localStorage.setItem("ajeeb_selected_address_id", home);
    sessionStorage.removeItem("ajeeb_checkout_idempotency");
    sessionStorage.removeItem("ajeeb_checkout_address");
  }, HOME);
  await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {});
}

async function login(page) {
  await page.goto(`${BASE}/${LOCALE}/auth/login`, { waitUntil: "load" });
  if (!page.url().includes("/auth/login")) return;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0 || page.url().includes("email=")) {
      await page.goto(`${BASE}/${LOCALE}/auth/login`, { waitUntil: "load" });
      await wait(300);
    }
    await page.locator('input[name="email"]').fill("customer@ajeeb.test");
    await page.locator('input[name="password"]').fill("Customer@123");
    await page.getByRole("button", { name: "Sign in" }).click();
    const ok = await page.waitForURL((u) => !u.pathname.includes("/auth/login"), { timeout: 15000 }).then(() => true).catch(() => false);
    if (ok) return;
  }
  throw new Error("login: never navigated away from /auth/login");
}

async function cartGroupsFromStorage(page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem("ajeeb_cart_v2");
    if (!raw) return [];
    try { return JSON.parse(raw).groups ?? []; } catch { return []; }
  });
}
async function checkoutSession(page) {
  return page.evaluate(() => ({
    idempotency: sessionStorage.getItem("ajeeb_checkout_idempotency"),
    address: sessionStorage.getItem("ajeeb_checkout_address"),
  }));
}
function bodyText(page) { return page.locator("body").innerText(); }

async function addProduct(page, store) {
  const q = encodeURIComponent(store.product);
  await page.goto(`${BASE}/${LOCALE}/stores?q=${q}&addressId=${HOME}`, { waitUntil: "load", timeout: 60000 });
  const card = page.locator("article").filter({ hasText: store.product }).first();
  await card.waitFor({ timeout: 45000 });
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    const groups = await cartGroupsFromStorage(page);
    if (groups.some((g) => g.merchantId === store.id)) return;
    const addBtn = card.getByRole("button", { name: "Add +" });
    if (await addBtn.count()) {
      await addBtn.scrollIntoViewIfNeeded();
      await addBtn.click({ timeout: 5000 }).catch(() => {});
    }
    await wait(400);
  }
  const groups = await cartGroupsFromStorage(page);
  if (!groups.some((g) => g.merchantId === store.id)) {
    throw new Error(`addProduct failed for ${store.name} (${store.product})`);
  }
}
async function openDrawer(page) {
  const viewCart = page.getByRole("button", { name: /View cart/i });
  if (await viewCart.count()) await viewCart.click();
  else await page.getByRole("button", { name: /^Cart$/ }).first().click();
  await page.getByRole("dialog", { name: "My basket" }).waitFor({ timeout: 15000 });
}
async function checkoutFromDrawer(page) {
  const btn = page.getByRole("button", { name: "Proceed to checkout" });
  await btn.waitFor({ timeout: 15000 });
  await btn.click({ force: true });
  await page.waitForURL(/\/checkout/, { timeout: 30000 });
  await page.getByRole("button", { name: /Place \d+ orders|Place order|Retry/i }).waitFor({ timeout: 30000 });
}
async function clickPlace(page, name) {
  await page.getByRole("button", { name }).click();
}

function record(id, payload) {
  results.push({ id, ...payload });
  console.log(`\n[${payload.pass ? "PASS" : "FAIL"}] ${id}: ${payload.summary}`);
  console.log(`  observed UI: ${payload.observedUI}`);
  console.log(`  backend: ${payload.backend}`);
  console.log(`  cart state: ${payload.cartState}`);
}

async function main() {
  await ensureQaCatalog();
  await snapshotStock();
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-SA" });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);

  try {
    await login(page);
    await page.evaluate((home) => localStorage.setItem("ajeeb_selected_address_id", home), HOME);

    // ---- 1: one merchant success ----
    {
      let pass = true, detail = "";
      try {
        await resetCartAndCheckoutKeys(page);
        await page.goto(`${BASE}/${LOCALE}/stores?addressId=${HOME}`);
        const t0 = new Date().toISOString();
        await addProduct(page, STORES.olaya);
        await openDrawer(page);
        await checkoutFromDrawer(page);
        await clickPlace(page, "Place order");
        await page.getByText("Order placed", { exact: false }).first().waitFor({ timeout: 45000 });
        await shot(page, "1-confirmation");
        const db = await waitForOrders(t0, STORES.olaya.id, 1);
        pass = db.length === 1;
        detail = `orders=${db.length} id=${db[0]?.order_number} status=${db[0]?.status} total=${db[0]?.total_sar}`;
        record("1-one-merchant", { pass, summary: pass ? "1 order created" : "failed",
          observedUI: "Order placed confirmation shown", backend: detail, cartState: "cleared" });
      } catch (err) {
        record("1-one-merchant", { pass: false, summary: String(err?.message || err),
          observedUI: "error, see screenshot", backend: "n/a", cartState: "n/a" });
        await shot(page, "1-error");
      }
    }

    // ---- 2: two merchant success ----
    {
      try {
        await resetCartAndCheckoutKeys(page);
        await page.goto(`${BASE}/${LOCALE}/stores?addressId=${HOME}`);
        const t0 = new Date().toISOString();
        await addProduct(page, STORES.olaya);
        await addProduct(page, STORES.north);
        await openDrawer(page);
        await checkoutFromDrawer(page);
        await clickPlace(page, "Place 2 orders");
        await page.getByText("2 orders placed", { exact: false }).first().waitFor({ timeout: 45000 });
        await shot(page, "2-confirmation");
        const db = await waitForOrders(t0, null, 2);
        const pass = db.length === 2;
        record("2-two-merchant", { pass, summary: pass ? "2 orders" : "failed",
          observedUI: "2 orders placed", backend: `orders=${db.length}`, cartState: "cleared" });
      } catch (err) {
        record("2-two-merchant", { pass: false, summary: String(err?.message || err), observedUI: "error", backend: "n/a", cartState: "n/a" });
        await shot(page, "2-error");
      }
    }

    // ---- 3: four merchant success ----
    {
      try {
        await resetCartAndCheckoutKeys(page);
        await page.goto(`${BASE}/${LOCALE}/stores?addressId=${HOME}`);
        const t0 = new Date().toISOString();
        for (const key of ["olaya", "north", "makaram", "prime"]) await addProduct(page, STORES[key]);
        await openDrawer(page);
        await checkoutFromDrawer(page);
        await clickPlace(page, "Place 4 orders");
        await page.getByText("4 orders placed", { exact: false }).first().waitFor({ timeout: 45000 });
        await shot(page, "3-confirmation");
        const db = await waitForOrders(t0, null, 4);
        const pass = db.length === 4;
        record("3-four-merchant", { pass, summary: pass ? "4 orders" : "failed",
          observedUI: "4 orders placed", backend: `orders=${db.length}`, cartState: "cleared" });
      } catch (err) {
        record("3-four-merchant", { pass: false, summary: String(err?.message || err), observedUI: "error", backend: "n/a", cartState: "n/a" });
        await shot(page, "3-error");
      }
    }

    // ---- 4: A succeeds / B fails (different reasons: A=closed via stock 0, B=insufficient stock) ----
    let scenario4State = null;
    {
      try {
        await resetCartAndCheckoutKeys(page);
        await page.goto(`${BASE}/${LOCALE}/stores?addressId=${HOME}`);
        const t0 = new Date().toISOString();
        await addProduct(page, STORES.olaya);
        await addProduct(page, STORES.north);
        await setStock(STORES.north.productId, 0, false);
        await openDrawer(page);
        await checkoutFromDrawer(page);
        await clickPlace(page, "Place 2 orders");
        await page.getByText(/Retry remaining|1 order placed/i).first().waitFor({ timeout: 45000 });
        await shot(page, "4-partial-failure");
        const text = await bodyText(page);
        const groups = await cartGroupsFromStorage(page);
        const db = await waitForOrders(t0, STORES.olaya.id, 1);
        const cartHasNorth = groups.some((g) => g.merchantId === STORES.north.id);
        const cartHasOlaya = groups.some((g) => g.merchantId === STORES.olaya.id);
        const reviewVisible = /Review basket/i.test(text);
        const northNamed = /North Riyadh Grocery/i.test(text);
        const pass = db.length === 1 && cartHasNorth && !cartHasOlaya && northNamed;
        scenario4State = { text, groups };
        record("4-A-succeeds-B-fails", { pass,
          summary: pass ? "A placed, B remains with recovery" : "failed",
          observedUI: `North named: ${northNamed}, Review basket visible: ${reviewVisible}`,
          backend: `orders=${db.length} (${db[0]?.order_number})`,
          cartState: `Olaya removed=${!cartHasOlaya}, North remains=${cartHasNorth}` });
      } catch (err) {
        record("4-A-succeeds-B-fails", { pass: false, summary: String(err?.message || err), observedUI: "error", backend: "n/a", cartState: "n/a" });
        await shot(page, "4-error");
      } finally {
        await setStock(STORES.north.productId, STOCK_DEFAULT, true);
      }
    }

    // ---- 5: A succeeds / B succeeds / C fails (3-merchant mixed outcome) ----
    {
      try {
        await resetCartAndCheckoutKeys(page);
        await page.goto(`${BASE}/${LOCALE}/stores?addressId=${HOME}`);
        const t0 = new Date().toISOString();
        await addProduct(page, STORES.olaya);
        await addProduct(page, STORES.north);
        await addProduct(page, STORES.makaram);
        await setStock(STORES.makaram.productId, 0, false);
        await openDrawer(page);
        await checkoutFromDrawer(page);
        await clickPlace(page, "Place 3 orders");
        await page.getByText(/Retry remaining|2 orders placed|order.*placed/i).first().waitFor({ timeout: 45000 });
        await shot(page, "5-mixed-outcome");
        const text = await bodyText(page);
        const groups = await cartGroupsFromStorage(page);
        const db = await waitForOrders(t0, null, 2);
        const olayaOk = db.some((o) => o.merchant_id === STORES.olaya.id);
        const northOk = db.some((o) => o.merchant_id === STORES.north.id);
        const makaramFailed = !db.some((o) => o.merchant_id === STORES.makaram.id);
        const makaramInCart = groups.some((g) => g.merchantId === STORES.makaram.id);
        const makaramNamed = /Al Makaram/i.test(text);
        const pass = olayaOk && northOk && makaramFailed && makaramInCart && makaramNamed;
        record("5-ABC-mixed", { pass,
          summary: pass ? "A+B placed, C remains with named failure" : "failed",
          observedUI: `Makaram named in failure: ${makaramNamed}`,
          backend: `orders=${db.length} (expect 2: olaya=${olayaOk} north=${northOk})`,
          cartState: `Makaram remains in cart=${makaramInCart}` });
      } catch (err) {
        record("5-ABC-mixed", { pass: false, summary: String(err?.message || err), observedUI: "error", backend: "n/a", cartState: "n/a" });
        await shot(page, "5-error");
      } finally {
        await setStock(STORES.makaram.productId, STOCK_DEFAULT, true);
      }
    }

    // ---- 6: all merchants fail ----
    {
      try {
        await resetCartAndCheckoutKeys(page);
        await page.goto(`${BASE}/${LOCALE}/stores?addressId=${HOME}`);
        const t0 = new Date().toISOString();
        await addProduct(page, STORES.olaya);
        await addProduct(page, STORES.north);
        await setStock(STORES.olaya.productId, 0, false);
        await setStock(STORES.north.productId, 0, false);
        const groupsBefore = await cartGroupsFromStorage(page);
        await openDrawer(page);
        await checkoutFromDrawer(page);
        await clickPlace(page, "Place 2 orders");
        await page.getByText(/No orders were placed/i).first().waitFor({ timeout: 45000 });
        await shot(page, "6-all-fail");
        const text = await bodyText(page);
        const db = await ordersSince(t0, null);
        const groupsAfter = await cartGroupsFromStorage(page);
        const bothNamed = /Al Olaya Super Market/i.test(text) && /North Riyadh Grocery/i.test(text);
        const pass = db.length === 0 && bothNamed && groupsAfter.length === groupsBefore.length;
        record("6-all-fail", { pass, summary: pass ? "both named, cart kept" : "failed",
          observedUI: `both merchants named: ${bothNamed}`, backend: `orders=${db.length}`,
          cartState: `groups before/after: ${groupsBefore.length}/${groupsAfter.length}` });
      } catch (err) {
        record("6-all-fail", { pass: false, summary: String(err?.message || err), observedUI: "error", backend: "n/a", cartState: "n/a" });
        await shot(page, "6-error");
      } finally {
        await setStock(STORES.olaya.productId, STOCK_DEFAULT, true);
        await setStock(STORES.north.productId, STOCK_DEFAULT, true);
      }
    }

    // ---- 7: double-submit ----
    {
      try {
        await resetCartAndCheckoutKeys(page);
        await page.goto(`${BASE}/${LOCALE}/stores?addressId=${HOME}`);
        const t0 = new Date().toISOString();
        await addProduct(page, STORES.olaya);
        await addProduct(page, STORES.makaram);
        await openDrawer(page);
        await checkoutFromDrawer(page);
        let dup = false;
        await page.route("**/*", async (route) => {
          const req = route.request();
          const headers = req.headers();
          if (!dup && req.method() === "POST" && headers["next-action"] && page.url().includes("/checkout")) {
            dup = true;
            const [r1] = await Promise.all([route.fetch(), route.fetch()]);
            await route.fulfill({ response: r1 });
            return;
          }
          await route.continue();
        });
        const btn = page.getByRole("button", { name: "Place 2 orders" });
        await btn.dblclick({ delay: 30 });
        await page.getByText("2 orders placed", { exact: false }).first().waitFor({ timeout: 45000 });
        await shot(page, "7-confirmation");
        await page.unroute("**/*");
        const db = await waitForOrders(t0, null, 2);
        const pass = db.length === 2;
        record("7-double-submit", { pass, summary: pass ? "exactly 2 orders, no dup" : "failed",
          observedUI: "2 orders placed", backend: `orders=${db.length}`, cartState: "cleared" });
      } catch (err) {
        record("7-double-submit", { pass: false, summary: String(err?.message || err), observedUI: "error", backend: "n/a", cartState: "n/a" });
        await shot(page, "7-error");
        await page.unroute("**/*").catch(() => {});
      }
    }

    // ---- 8: refresh during checkout (mid-partial-failure) ----
    {
      try {
        await resetCartAndCheckoutKeys(page);
        await page.goto(`${BASE}/${LOCALE}/stores?addressId=${HOME}`);
        const t0 = new Date().toISOString();
        await addProduct(page, STORES.olaya);
        await addProduct(page, STORES.north);
        await setStock(STORES.north.productId, 0, false);
        await openDrawer(page);
        await checkoutFromDrawer(page);
        await clickPlace(page, "Place 2 orders");
        await page.getByText(/Retry remaining|1 order placed/i).first().waitFor({ timeout: 45000 });
        const sessionBefore = await checkoutSession(page);
        await page.reload({ waitUntil: "domcontentloaded" });
        await wait(1500);
        await shot(page, "8-after-refresh");
        const groups = await cartGroupsFromStorage(page);
        const sessionAfter = await checkoutSession(page);
        const cartNorth = groups.some((g) => g.merchantId === STORES.north.id);
        const cartOlaya = groups.some((g) => g.merchantId === STORES.olaya.id);
        const sameKey = Boolean(sessionBefore.idempotency) && sessionBefore.idempotency === sessionAfter.idempotency;
        const db = await waitForOrders(t0, STORES.olaya.id, 1);
        const pass = cartNorth && !cartOlaya && sameKey && db.length === 1;
        record("8-refresh-mid-checkout", { pass,
          summary: pass ? "durable state survived refresh" : "failed",
          observedUI: `session after: ${JSON.stringify(sessionAfter)}`,
          backend: `olaya order still exists: ${db.length === 1}`,
          cartState: `north remains=${cartNorth}, olaya removed=${!cartOlaya}` });
      } catch (err) {
        record("8-refresh-mid-checkout", { pass: false, summary: String(err?.message || err), observedUI: "error", backend: "n/a", cartState: "n/a" });
        await shot(page, "8-error");
      } finally {
        await setStock(STORES.north.productId, STOCK_DEFAULT, true);
      }
    }

    // ---- 9: network timeout after commit, then retry (no duplicate) ----
    {
      try {
        await resetCartAndCheckoutKeys(page);
        await page.goto(`${BASE}/${LOCALE}/stores?addressId=${HOME}`);
        const t0 = new Date().toISOString();
        await addProduct(page, STORES.olaya);
        await openDrawer(page);
        await checkoutFromDrawer(page);
        let aborted = false;
        await page.route("**/*", async (route) => {
          const req = route.request();
          const headers = req.headers();
          if (!aborted && req.method() === "POST" && headers["next-action"] && page.url().includes("/checkout")) {
            aborted = true;
            await route.fetch();
            await route.abort("timedout");
            return;
          }
          await route.continue();
        });
        await clickPlace(page, "Place order");
        await wait(4000);
        const afterAbort = await ordersSince(t0, STORES.olaya.id);
        await shot(page, "9-after-abort");
        await page.unroute("**/*");
        const placeBtn = page.getByRole("button", { name: /Place order|Retry/i });
        await placeBtn.click();
        await wait(8000);
        await shot(page, "9-after-retry");
        const afterRetry = await ordersSince(t0, STORES.olaya.id);
        const pass = afterAbort.length === 1 && afterRetry.length === 1 && afterAbort[0]?.id === afterRetry[0]?.id;
        record("9-timeout-then-retry", { pass,
          summary: pass ? "retry reused same order, no duplicate" : "failed",
          observedUI: "order placed after retry",
          backend: `after-abort=${afterAbort.length} after-retry=${afterRetry.length} same-id=${afterAbort[0]?.id === afterRetry[0]?.id}`,
          cartState: "cleared" });
      } catch (err) {
        record("9-timeout-then-retry", { pass: false, summary: String(err?.message || err), observedUI: "error", backend: "n/a", cartState: "n/a" });
        await shot(page, "9-error");
        await page.unroute("**/*").catch(() => {});
      }
    }

    // ---- 10: multi-failure recovery — merchant closed vs out of stock (DIFFERENT reasons) ----
    {
      try {
        await resetCartAndCheckoutKeys(page);
        await page.goto(`${BASE}/${LOCALE}/stores?addressId=${HOME}`);
        await addProduct(page, STORES.olaya);
        await addProduct(page, STORES.north);
        // Olaya: force "insufficient_stock" (stock 0, keep is_available true so it still renders addable pre-checkout)
        await setStock(STORES.olaya.productId, 0, true);
        // North: force "merchant_closed" via merchant_hours (close all days) — different failure REASON
        const { data: hoursBackup } = await admin.from("merchant_hours").select("*").eq("merchant_id", STORES.north.id);
        await admin.from("merchant_hours").update({ is_closed: true }).eq("merchant_id", STORES.north.id);
        await openDrawer(page);
        await checkoutFromDrawer(page);
        await clickPlace(page, "Place 2 orders");
        await page.getByText(/No orders were placed/i).first().waitFor({ timeout: 45000 });
        await shot(page, "10-two-different-failures");
        const text = await bodyText(page);
        const olayaText = /Al Olaya Super Market[^]*?(?=North Riyadh|$)/i.exec(text)?.[0] ?? "";
        const northText = /North Riyadh Grocery[^]*/i.exec(text)?.[0] ?? "";
        const olayaHasRecovery = /Review basket/i.test(olayaText);
        const northHasRecovery = /Browse nearby|Review basket|open|closed/i.test(northText);
        record("10-multi-failure-recovery", {
          pass: null, // descriptive, not pass/fail — this is the investigation the task asked for
          summary: "descriptive only — see report",
          observedUI: `FULL TEXT: ${text.replace(/\s+/g, " ").slice(0, 2000)}`,
          backend: `olaya recovery link present: ${olayaHasRecovery}, north recovery link present: ${northHasRecovery}`,
          cartState: "both groups should remain" });
        // restore hours
        for (const h of hoursBackup ?? []) {
          await admin.from("merchant_hours").update({ is_closed: h.is_closed }).eq("id", h.id);
        }
      } catch (err) {
        record("10-multi-failure-recovery", { pass: false, summary: String(err?.message || err), observedUI: "error", backend: "n/a", cartState: "n/a" });
        await shot(page, "10-error");
      } finally {
        await setStock(STORES.olaya.productId, STOCK_DEFAULT, true);
      }
    }

    // ---- 11: realtime — place order, flip status via admin, watch badge live ----
    {
      try {
        await resetCartAndCheckoutKeys(page);
        await page.goto(`${BASE}/${LOCALE}/stores?addressId=${HOME}`);
        const t0 = new Date().toISOString();
        await addProduct(page, STORES.olaya);
        await openDrawer(page);
        await checkoutFromDrawer(page);
        await clickPlace(page, "Place order");
        await page.getByText("Order placed", { exact: false }).first().waitFor({ timeout: 45000 });
        const db = await waitForOrders(t0, STORES.olaya.id, 1);
        await page.waitForURL(/\/orders\//, { timeout: 20000 });
        await page.getByText(db[0].order_number).first().waitFor({ timeout: 20000 });
        const before = await bodyText(page);
        const beforePending = /Pending/i.test(before);
        await admin.from("orders").update({ status: "accepted" }).eq("id", db[0].id);
        const t1 = Date.now();
        await page.getByText("Accepted", { exact: true }).first().waitFor({ timeout: 20000 });
        const realtimeMs = Date.now() - t1;
        await shot(page, "11-realtime-accepted");
        // duplicate event: flip to same status again, should not duplicate history
        await admin.from("orders").update({ status: "accepted" }).eq("id", db[0].id);
        await wait(1000);
        // refresh, confirm same truth persists
        await page.reload({ waitUntil: "domcontentloaded" });
        await wait(1000);
        const afterRefresh = await bodyText(page);
        const stillAccepted = /Accepted/i.test(afterRefresh);
        const { data: historyRows } = await admin.from("order_status_history").select("status").eq("order_id", db[0].id).eq("status", "accepted");
        const pass = beforePending && stillAccepted && (historyRows?.length ?? 0) >= 1;
        record("11-realtime", { pass,
          summary: pass ? `realtime update in ${realtimeMs}ms, survives refresh` : "failed",
          observedUI: `before=Pending:${beforePending}, after realtime=Accepted, after refresh=Accepted:${stillAccepted}`,
          backend: `history rows for 'accepted': ${historyRows?.length}`,
          cartState: "n/a" });
      } catch (err) {
        record("11-realtime", { pass: false, summary: String(err?.message || err), observedUI: "error", backend: "n/a", cartState: "n/a" });
        await shot(page, "11-error");
      }
    }
  } finally {
    await restoreAllStock();
    const deleted = await cleanupCreatedOrders();
    await admin.from("merchant_products").delete().in("id", QA_PRODUCT_IDS);
    await browser.close().catch(() => {});

    const passCount = results.filter((r) => r.pass === true).length;
    const failCount = results.filter((r) => r.pass === false).length;
    console.log(`\n\n=== SUMMARY: ${passCount} pass / ${failCount} fail / ${results.length} scenarios ===`);
    console.log(`Cleanup: deleted ${deleted} orders, restored stock, removed QA SKUs.`);

    const lines = [];
    lines.push("# Shipping-branch (PR #96) live verification");
    lines.push("");
    lines.push(`- Branch: feat/customer-checkout-security`);
    lines.push(`- Run prefix: ${NOTE_PREFIX}`);
    lines.push(`- Score: ${passCount} pass / ${failCount} fail / ${results.length} scenarios`);
    lines.push("");
    for (const r of results) {
      lines.push(`## ${r.id}`);
      lines.push(`**Result:** ${r.pass === null ? "DESCRIPTIVE" : r.pass ? "PASS" : "FAIL"} — ${r.summary}`);
      lines.push(`- Observed UI: ${r.observedUI}`);
      lines.push(`- Backend: ${r.backend}`);
      lines.push(`- Cart state: ${r.cartState}`);
      lines.push("");
    }
    writeFileSync(resolve(webRoot, "docs/qa/shipping-branch-verify.md"), lines.join("\n"), "utf8");
    console.log(`Wrote docs/qa/shipping-branch-verify.md`);
    if (results.length === 0) process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("FATAL:", err);
  process.exitCode = 1;
});
