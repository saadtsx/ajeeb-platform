/**
 * Creates demo Supabase Auth users via Admin API (service role).
 * Run AFTER migrations. Then run supabase/seed.sql for catalog data.
 *
 * Usage: npm run seed:demo-users
 * Requires: NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in .env.local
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
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local"
  );
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const DEMO_USERS = [
  {
    id: "a0000000-0000-4000-8000-000000000001",
    email: "customer@ajeeb.test",
    password: "Customer@123",
    fullName: "Demo Customer",
    role: "customer",
  },
  {
    id: "a0000000-0000-4000-8000-000000000002",
    email: "merchant1@ajeeb.test",
    password: "Merchant@123",
    fullName: "Merchant One",
    role: "merchant",
  },
  {
    id: "a0000000-0000-4000-8000-000000000003",
    email: "merchant2@ajeeb.test",
    password: "Merchant@123",
    fullName: "Merchant Two",
    role: "merchant",
  },
  {
    id: "a0000000-0000-4000-8000-000000000004",
    email: "merchant3@ajeeb.test",
    password: "Merchant@123",
    fullName: "Merchant Three",
    role: "merchant",
  },
  {
    id: "a0000000-0000-4000-8000-000000000005",
    email: "driver1@ajeeb.test",
    password: "Driver@123",
    fullName: "Demo Driver",
    role: "driver",
  },
  {
    id: "a0000000-0000-4000-8000-000000000006",
    email: "admin@ajeeb.test",
    password: "Admin@123",
    fullName: "Demo Admin",
    role: "admin",
  },
];

async function upsertAuthUser(user) {
  const { data: existing } = await supabase.auth.admin.getUserById(user.id);

  if (existing?.user) {
    const { error } = await supabase.auth.admin.updateUserById(user.id, {
      email: user.email,
      password: user.password,
      email_confirm: true,
      user_metadata: { full_name: user.fullName },
    });
    if (error) throw new Error(`${user.email}: ${error.message}`);
    console.log(`Updated auth user: ${user.email}`);
  } else {
    const { error } = await supabase.auth.admin.createUser({
      id: user.id,
      email: user.email,
      password: user.password,
      email_confirm: true,
      user_metadata: { full_name: user.fullName },
    });
    if (error) throw new Error(`${user.email}: ${error.message}`);
    console.log(`Created auth user: ${user.email}`);
  }

  const { error: roleError } = await supabase.from("users").upsert(
    {
      id: user.id,
      email: user.email,
      full_name: user.fullName,
      role: user.role,
      locale: "ar",
    },
    { onConflict: "id" }
  );

  if (roleError) {
    throw new Error(`${user.email} public.users: ${roleError.message}`);
  }
}

for (const user of DEMO_USERS) {
  await upsertAuthUser(user);
}

console.log("Demo auth users ready. Run supabase/seed.sql next.");
