import postgres from "postgres";
import { readFileSync, existsSync } from "node:fs";

/** Loads .env.local / .env for scripts (Next.js does this for the app itself). */
export function loadEnvFiles() {
  for (const file of [".env.local", ".env"]) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!match || process.env[match[1]] !== undefined) continue;
      process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, "$2");
    }
  }
}

// Same rules as src/lib/db-url.ts: DATABASE_URL, or the Vercel × Supabase integration names.
const URL_KEYS = ["DATABASE_URL", "POSTGRES_URL", "POSTGRES_PRISMA_URL"];
const DROP_PARAMS = ["supa", "sslmode", "pgbouncer", "connection_limit", "pool_timeout", "schema", "sslrootcert", "sslcert", "sslkey"];

export function connect() {
  loadEnvFiles();
  const key = URL_KEYS.find((k) => (process.env[k] ?? "").trim());
  if (!key) {
    console.error("DATABASE_URL (or POSTGRES_URL) is not set. Add it to .env.local or the environment.");
    process.exit(1);
  }
  const parsed = new URL(process.env[key].trim());
  const mode = parsed.searchParams.get("sslmode");
  DROP_PARAMS.forEach((p) => parsed.searchParams.delete(p));
  const explicit = process.env.DATABASE_SSL;
  const useSsl = explicit ? explicit !== "disable" : mode ? mode !== "disable" : true;
  return postgres(parsed.toString(), { ssl: useSsl ? "require" : false, max: 1, prepare: false, onnotice: () => {} });
}
