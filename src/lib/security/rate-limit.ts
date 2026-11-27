import "server-only";
import { sql } from "@/lib/db";

/**
 * Fixed-window rate limit stored in Postgres, so it works across serverless instances.
 * Returns whether the call is allowed and how many calls were made in the current window.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  const rows = await sql<{ count: number }[]>`
    insert into rate_limits as r (key, window_start, count)
    values (${key}, now(), 1)
    on conflict (key) do update set
      count = case when r.window_start < now() - make_interval(secs => ${windowSeconds}) then 1 else r.count + 1 end,
      window_start = case when r.window_start < now() - make_interval(secs => ${windowSeconds}) then now() else r.window_start end
    returning count`;
  const count = Number(rows[0]?.count ?? 1);
  return { allowed: count <= limit, count, limit };
}

export async function resetRateLimit(key: string) {
  await sql`delete from rate_limits where key = ${key}`;
}
