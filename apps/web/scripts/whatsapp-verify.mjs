/**
 * Verify Authentica registration OTP (WhatsApp / SMS).
 *
 * Usage:
 *   npm run verify:whatsapp
 *   npm run verify:whatsapp -- --send +966550811970
 */
import { loadEnvLocal, normalizeEnvSecret } from "./load-env-local.mjs";

loadEnvLocal();

const BASE_URL = "https://api.authentica.sa/api/v2";
const apiKey = normalizeEnvSecret(
  process.env.AUTHENTICA_API_KEY || process.env.WHATSAPP_API_TOKEN
);
const sendTo = process.argv.includes("--send")
  ? process.argv[process.argv.indexOf("--send") + 1]
  : null;

function fail(msg) {
  console.error("FAIL:", msg);
  process.exit(1);
}

function ok(msg) {
  console.log("OK:", msg);
}

if (!apiKey) {
  fail("AUTHENTICA_API_KEY is missing in .env.local");
}

ok("Authentica API key loaded");

const balanceRes = await fetch(`${BASE_URL}/balance`, {
  headers: { "X-Authorization": apiKey, Accept: "application/json" },
});
const balanceBody = await balanceRes.json().catch(() => null);

if (!balanceRes.ok) {
  fail(
    `Authentica auth failed (${balanceRes.status}): ${JSON.stringify(balanceBody)}`
  );
}

ok(`Authentica auth OK — balance: ${JSON.stringify(balanceBody?.data ?? balanceBody)}`);

if (!sendTo) {
  console.log("\nDry run passed. To send a test registration OTP:");
  console.log("  npm run verify:whatsapp -- --send +966550811970");
  process.exit(0);
}

const phone = sendTo.startsWith("+") ? sendTo : `+${sendTo.replace(/\D/g, "")}`;
const templateId = Number(process.env.AUTHENTICA_WHATSAPP_TEMPLATE_ID || "1");
const method =
  process.env.AUTHENTICA_REGISTRATION_OTP_METHOD?.trim().toLowerCase() === "sms"
    ? "sms"
    : "whatsapp";

const waRes = await fetch(`${BASE_URL}/send-otp`, {
  method: "POST",
  headers: {
    "X-Authorization": apiKey,
    Accept: "application/json",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    method,
    phone,
    template_id: templateId,
    otp: "123456",
  }),
});

const waText = await waRes.text();
if (!waRes.ok) {
  fail(`Registration OTP send failed (${waRes.status}): ${waText}`);
}

ok(`test registration OTP sent via ${method} to ${phone}`);
console.log(waText);
