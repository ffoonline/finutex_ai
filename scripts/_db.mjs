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

export function connect() {
  loadEnvFiles();
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set. Add it to .env.local or the environment.");
    process.exit(1);
  }
  const ssl = (process.env.DATABASE_SSL ?? "require") === "disable" ? false : "require";
  return postgres(url, { ssl, max: 1, prepare: false, onnotice: () => {} });
}
