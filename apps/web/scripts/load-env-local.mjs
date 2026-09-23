import { readFileSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

/** Normalize secrets loaded from .env.local (quotes, escaped `$`). */
export function normalizeEnvSecret(value) {
  if (!value) return undefined;
  let trimmed = String(value).trim();
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  trimmed = trimmed.replace(/\\\$/g, "$");
  return trimmed || undefined;
}

/** Load apps/web/.env.local into process.env (does not override existing vars). */
export function loadEnvLocal() {
  const __dirname = dirname(fileURLToPath(import.meta.url));
  const envPath = resolve(__dirname, "../.env.local");
  if (!existsSync(envPath)) return;

  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const raw = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) {
      process.env[key] = normalizeEnvSecret(raw) ?? raw;
    }
  }
}
