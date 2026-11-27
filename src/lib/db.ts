import "server-only";
import postgres from "postgres";
import { env } from "@/lib/env";

/**
 * One small connection pool per serverless instance. `prepare: false` keeps it compatible
 * with Supabase's transaction pooler (PgBouncer, port 6543).
 */
type Sql = ReturnType<typeof postgres>;

const globalForDb = globalThis as unknown as { __finutexSql?: Sql };

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super("DATABASE_URL / POSTGRES_URL is not configured");
  }
}

export function getSql(): Sql {
  if (globalForDb.__finutexSql) return globalForDb.__finutexSql;
  const url = env.databaseUrl();
  if (!url) throw new DatabaseNotConfiguredError();
  const sql = postgres(url, {
    ssl: env.databaseSsl() ? "require" : false,
    max: Number(process.env.DATABASE_POOL_MAX ?? 3),
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
    onnotice: () => {},
    transform: { undefined: null },
  });
  globalForDb.__finutexSql = sql;
  return sql;
}

/** Lazily-resolved tagged template, so importing this module never needs a database. */
export const sql = new Proxy(function () {} as unknown as Sql, {
  apply(_target, _this, args) {
    return (getSql() as unknown as (...a: unknown[]) => unknown)(...args);
  },
  get(_target, prop) {
    const real = getSql() as unknown as Record<string | symbol, unknown>;
    const value = real[prop];
    return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(real) : value;
  },
});
