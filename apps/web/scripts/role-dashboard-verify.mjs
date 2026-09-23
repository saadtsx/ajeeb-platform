/**
 * Browser verification for role dashboards (local or production).
 * Usage: node scripts/role-dashboard-verify.mjs [baseUrl]
 */
import { chromium } from "playwright";

const baseUrl = process.argv[2] ?? "http://localhost:3000";
const locale = "en";

const ACCOUNTS = {
  customer: { email: "customer@ajeeb.test", password: "Customer@123" },
  merchant: { email: "merchant1@ajeeb.test", password: "Merchant@123" },
  driver: { email: "driver1@ajeeb.test", password: "Driver@123" },
  admin: { email: "admin@ajeeb.test", password: "Admin@123" },
};

const ERROR_MARKERS = [
  "Something went wrong",
  "حدث خطأ غير متوقع",
  "cannot add postgres_changes",
];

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

async function dismissDemoModal(page) {
  const gotIt = page.getByRole("button", { name: /Got it|فهمت/ });
  if (await gotIt.isVisible().catch(() => false)) {
    await gotIt.click();
    await page.waitForTimeout(300);
  }
}

async function login(page, email, password) {
  await page.goto(`${baseUrl}/${locale}/auth/login`, { waitUntil: "networkidle" });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL((url) => !url.pathname.includes("/auth/login"), {
    timeout: 15000,
  });
  await dismissDemoModal(page);
}

async function assertPageHealthy(page, label) {
  await page.waitForTimeout(1500);
  const body = await page.locator("body").innerText();
  for (const marker of ERROR_MARKERS) {
    if (body.includes(marker)) {
      throw new Error(`Error UI visible: ${marker}`);
    }
  }
  ok(label);
}

async function visit(page, path, label) {
  const errors = [];
  const onConsole = (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  };
  page.on("console", onConsole);

  await page.goto(`${baseUrl}/${locale}${path}`, { waitUntil: "networkidle" });
  await dismissDemoModal(page);
  await assertPageHealthy(page, label);

  const realtimeCrash = errors.find((e) =>
    e.includes("cannot add postgres_changes")
  );
  if (realtimeCrash) {
    throw new Error(realtimeCrash);
  }

  page.off("console", onConsole);
}

async function main() {
  console.log(`Role dashboard verification @ ${baseUrl}\n`);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    await login(page, ACCOUNTS.merchant.email, ACCOUNTS.merchant.password);
    await visit(page, "/merchant", "Merchant dashboard");
    await visit(page, "/merchant/orders", "Merchant orders");

    await page.context().clearCookies();
    await login(page, ACCOUNTS.driver.email, ACCOUNTS.driver.password);
    await visit(page, "/driver", "Driver dashboard");
    await visit(page, "/driver/orders", "Driver deliveries");

    await page.context().clearCookies();
    await login(page, ACCOUNTS.admin.email, ACCOUNTS.admin.password);
    await visit(page, "/admin", "Admin dashboard");
    await visit(page, "/admin/orders", "Admin orders monitor");
    await visit(page, "/admin/subscriptions", "Admin subscription monitor");

    await page.context().clearCookies();
    await login(page, ACCOUNTS.customer.email, ACCOUNTS.customer.password);
    await visit(page, "/orders", "Customer orders list");

    const { data: order } = await page.evaluate(async () => {
      return { data: null };
    });
    void order;
    const ordersLink = page.locator(`a[href*="/orders/"]`).first();
    if (await ordersLink.count()) {
      await ordersLink.click({ force: true });
      await page.waitForLoadState("networkidle");
      await dismissDemoModal(page);
      await assertPageHealthy(page, "Customer order detail");
    } else {
      ok("Customer order detail (skipped — no orders)");
    }
  } catch (err) {
    fail("Role dashboard check", err instanceof Error ? err.message : String(err));
  } finally {
    await browser.close();
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

main();
