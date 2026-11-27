#!/usr/bin/env node
// Applies db/migrations/*.sql in order, once each, inside a transaction per file.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { connect } from "./_db.mjs";

const sql = connect();
const dir = "db/migrations";

try {
  await sql`create table if not exists schema_migrations (version text primary key, applied_at timestamptz not null default now())`;
  const applied = new Set((await sql`select version from schema_migrations`).map((row) => row.version));
  const files = readdirSync(dir).filter((file) => file.endsWith(".sql")).sort();
  let count = 0;
  for (const file of files) {
    if (applied.has(file)) continue;
    const body = readFileSync(join(dir, file), "utf8");
    await sql.begin(async (tx) => {
      await tx.unsafe(body);
      await tx`insert into schema_migrations (version) values (${file})`;
    });
    console.log(`applied ${file}`);
    count += 1;
  }
  console.log(count ? `${count} migration(s) applied.` : "Database is up to date.");
} catch (error) {
  console.error("Migration failed:", error.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
