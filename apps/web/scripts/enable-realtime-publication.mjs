/**
 * Legacy helper: prints SQL to enable Supabase Realtime on order tables.
 *
 * Preferred: apply migration `supabase/migrations/00013_realtime_publication.sql`
 * (included in the standard 00001 → 00013 migration sequence).
 *
 * Use this script only for environments that predate migration 00013.
 * Usage: npm run enable:realtime
 */
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const migrationPath = resolve(
  __dirname,
  "../supabase/migrations/00013_realtime_publication.sql"
);

const sql = readFileSync(migrationPath, "utf8").trim();

console.log(
  "Preferred: apply supabase/migrations/00013_realtime_publication.sql with your migration workflow.\n"
);
console.log(
  "Legacy (manual SQL Editor): copy and run the SQL below if 00013 was not applied.\n"
);
console.log(sql);
console.log("\nApply in Supabase Dashboard → SQL Editor");
