/**
 * Reads migration SQL files and prints them for manual MCP apply.
 * Usage: node scripts/apply-migrations-mcp.mjs 00002
 */
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node apply-migrations-mcp.mjs <migration-file.sql>");
  process.exit(1);
}

const __dirname = dirname(fileURLToPath(import.meta.url));
const sql = readFileSync(
  resolve(__dirname, "../supabase/migrations", file),
  "utf8"
);
console.log(sql);
