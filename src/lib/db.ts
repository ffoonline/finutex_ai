import "server-only";
import postgres from "postgres";
import { env } from "@/lib/env";
import { POSTGRES_POOL_OPTIONS } from "@/lib/db-options";

/**
 * One small connection pool per serverless instance. Conservative pipeline and timeout
 * settings keep it compatible with Supabase's transaction pooler (port 6543).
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
  const maxConnections = Number(process.env.DATABASE_POOL_MAX ?? POSTGRES_POOL_OPTIONS.max);
  console.info("[db] PostgreSQL client initialized", {
    connectionVariable: env.databaseUrlKey(),
    ssl: env.databaseSsl() ? "required" : "disabled",
    maxConnections,
    connectTimeoutSeconds: POSTGRES_POOL_OPTIONS.connect_timeout,
    queueTimeoutSeconds: POSTGRES_POOL_OPTIONS.queue_timeout,
    queryTimeoutSeconds: POSTGRES_POOL_OPTIONS.query_timeout,
    maxPipeline: POSTGRES_POOL_OPTIONS.max_pipeline,
  });
  const sql = postgres(url, {
    ...POSTGRES_POOL_OPTIONS,
    max: maxConnections,
    ssl: env.databaseSsl() ? "require" : false,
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
