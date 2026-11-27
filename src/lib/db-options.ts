/**
 * Serverless-safe settings for the Vercel/Supabase transaction pooler.
 * Supavisor versions before 2.10 can hang on pipelined transaction-mode queries;
 * max_pipeline: 1 avoids that compatibility hazard. All waits are bounded so a
 * silent pooler cannot consume the full Vercel function timeout.
 */
export const POSTGRES_POOL_OPTIONS = {
  max: 3,
  idle_timeout: 20,
  connect_timeout: 10,
  queue_timeout: 5,
  query_timeout: 10,
  max_pipeline: 1,
  prepare: false,
} as const;
