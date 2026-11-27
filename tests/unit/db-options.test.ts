import { test } from "node:test";
import assert from "node:assert/strict";
import { POSTGRES_POOL_OPTIONS } from "../../src/lib/db-options";

test("Postgres pool avoids Supavisor transaction-mode pipelining", () => {
  assert.equal(POSTGRES_POOL_OPTIONS.max_pipeline, 1);
  assert.equal(POSTGRES_POOL_OPTIONS.prepare, false);
});

test("Postgres connection, queue and query waits are bounded", () => {
  assert.equal(POSTGRES_POOL_OPTIONS.connect_timeout, 10);
  assert.equal(POSTGRES_POOL_OPTIONS.queue_timeout, 5);
  assert.equal(POSTGRES_POOL_OPTIONS.query_timeout, 10);
});
