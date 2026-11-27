/**
 * Resolves the Postgres connection string. Accepts DATABASE_URL, or the names that the
 * Vercel × Supabase integration installs (POSTGRES_URL is the pooled, serverless-friendly one).
 * Pure module: no server-only import so it can be unit-tested.
 */
export const DATABASE_URL_KEYS = ["DATABASE_URL", "POSTGRES_URL", "POSTGRES_PRISMA_URL"] as const;

// Query parameters added by Prisma / Supabase / Vercel that the `postgres` driver would send
// to the server as unknown runtime settings (which fails), so they are removed here.
const DROP_PARAMS = ["supa", "sslmode", "pgbouncer", "connection_limit", "pool_timeout", "schema", "sslrootcert", "sslcert", "sslkey"];

export function resolveDatabaseUrl(source: Record<string, string | undefined>) {
  for (const key of DATABASE_URL_KEYS) {
    const value = (source[key] ?? "").trim();
    if (value) return { key, value };
  }
  return null;
}

export function normalizeDatabaseUrl(raw: string): { url: string; sslFromUrl: boolean | null } {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { url: raw, sslFromUrl: null };
  }
  const mode = parsed.searchParams.get("sslmode");
  for (const param of DROP_PARAMS) parsed.searchParams.delete(param);
  const sslFromUrl = mode === null ? null : mode !== "disable";
  return { url: parsed.toString(), sslFromUrl };
}
