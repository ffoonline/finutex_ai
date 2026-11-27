#!/usr/bin/env node
// Inserts the starting knowledge base (db/seed/knowledge.json). Existing slugs are left
// untouched, so re-running never overwrites edits made in the dashboard.
// If OPENAI_API_KEY is set, embeddings are generated for entries that do not have one yet.
import { readFileSync } from "node:fs";
import { connect } from "./_db.mjs";

const sql = connect();
const { entries } = JSON.parse(readFileSync("db/seed/knowledge.json", "utf8"));

async function embed(texts) {
  const base = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small";
  const response = await fetch(`${base}/embeddings`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({ model, input: texts }),
  });
  if (!response.ok) throw new Error(`Embeddings request failed (${response.status})`);
  const json = await response.json();
  return { model, vectors: json.data.sort((a, b) => a.index - b.index).map((item) => item.embedding) };
}

try {
  let inserted = 0;
  for (const entry of entries) {
    const rows = await sql`
      insert into knowledge_entries (slug, category, kind, title, content, keywords, source_url, pinned, priority)
      values (${entry.slug}, ${entry.category}, ${entry.kind}, ${entry.title}, ${entry.content},
              ${entry.keywords}, ${entry.source_url}, ${entry.pinned ?? false}, ${entry.priority ?? 0})
      on conflict (slug) do nothing
      returning id`;
    inserted += rows.length;
  }
  console.log(`Knowledge: ${inserted} new entr${inserted === 1 ? "y" : "ies"} (${entries.length - inserted} already present).`);

  if (process.env.OPENAI_API_KEY) {
    const pending = await sql`select id, title, content, keywords from knowledge_entries where embedding is null and is_active`;
    for (let i = 0; i < pending.length; i += 32) {
      const batch = pending.slice(i, i + 32);
      const { model, vectors } = await embed(batch.map((row) => `${row.title}\n${row.keywords.join(", ")}\n${row.content}`.slice(0, 8000)));
      for (let j = 0; j < batch.length; j += 1) {
        await sql`update knowledge_entries set embedding = ${vectors[j]}::real[], embedding_model = ${model}, embedded_at = now() where id = ${batch[j].id}`;
      }
    }
    console.log(`Embeddings: ${pending.length} entr${pending.length === 1 ? "y" : "ies"} indexed.`);
  } else {
    console.log("Embeddings: skipped (OPENAI_API_KEY not set). Use “Re-index knowledge” in the dashboard later.");
  }
} catch (error) {
  console.error("Seed failed:", error.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
