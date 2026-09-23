/**
 * One-off: reset demo merchant passwords via Supabase Admin API.
 * Usage: node --env-file=.env.local scripts/update-merchant-passwords.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const envPath = resolve(__dirname, "../.env.local");

if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const emails = [
  "merchant1@ajeeb.test",
  "merchant2@ajeeb.test",
  "merchant3@ajeeb.test",
  "merchant4@ajeeb.test",
  "merchant5@ajeeb.test",
];
const password = "Merchant@123";

if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(url, key, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const emailToUser = new Map();
let page = 1;

while (true) {
  const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) {
    console.error("listUsers failed:", error.message);
    process.exit(1);
  }
  for (const user of data.users) {
    if (user.email) emailToUser.set(user.email.toLowerCase(), user);
  }
  if (data.users.length < 1000) break;
  page += 1;
}

let ok = 0;
let failed = 0;

for (const email of emails) {
  const user = emailToUser.get(email.toLowerCase());
  if (!user) {
    console.error("NOT FOUND:", email);
    failed += 1;
    continue;
  }

  const { error } = await supabase.auth.admin.updateUserById(user.id, {
    password,
    email_confirm: true,
  });

  if (error) {
    console.error("FAILED:", email, error.message);
    failed += 1;
  } else {
    console.log("UPDATED:", email);
    ok += 1;
  }
}

console.log(`Done: ${ok} updated, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
