import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeDatabaseUrl, resolveDatabaseUrl } from "../../src/lib/db-url";

test("DATABASE_URL wins, then the Vercel × Supabase integration names", () => {
  assert.equal(resolveDatabaseUrl({ DATABASE_URL: "postgres://a", POSTGRES_URL: "postgres://b" })?.key, "DATABASE_URL");
  assert.equal(resolveDatabaseUrl({ POSTGRES_URL: "postgres://b", POSTGRES_PRISMA_URL: "postgres://c" })?.key, "POSTGRES_URL");
  assert.equal(resolveDatabaseUrl({ POSTGRES_PRISMA_URL: "postgres://c" })?.key, "POSTGRES_PRISMA_URL");
  assert.equal(resolveDatabaseUrl({ DATABASE_URL: "  " }), null);
});

test("integration-specific query parameters are removed and sslmode is honoured", () => {
  const r = normalizeDatabaseUrl("postgres://postgres.ref:pw@aws-0-us-west-2.pooler.supabase.com:6543/postgres?sslmode=require&supa=base-pooler.x");
  assert.equal(r.url, "postgres://postgres.ref:pw@aws-0-us-west-2.pooler.supabase.com:6543/postgres");
  assert.equal(r.sslFromUrl, true);
  assert.equal(normalizeDatabaseUrl("postgres://u@h/db?sslmode=disable").sslFromUrl, false);
  assert.equal(normalizeDatabaseUrl("postgres://u@h/db?pgbouncer=true&connection_limit=1").url, "postgres://u@h/db");
  assert.equal(normalizeDatabaseUrl("postgres://u@h/db").sslFromUrl, null);
  assert.equal(normalizeDatabaseUrl("postgres://u@h/db?application_name=x").url, "postgres://u@h/db?application_name=x");
});
