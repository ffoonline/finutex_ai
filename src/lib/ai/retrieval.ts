import "server-only";
import { sql } from "@/lib/db";
import { embedTexts } from "@/lib/ai/openai";
import { cosine, queryTerms, rankCandidates, toTsQuery } from "@/lib/ai/retrieval-score";
import type { KnowledgeEntry } from "@/lib/types";
import { env } from "@/lib/env";

export type RetrievedEntry = Pick<KnowledgeEntry, "id" | "category" | "kind" | "title" | "content" | "source_url" | "pinned"> & {
  score: number;
  reason: "matched" | "pinned";
};

type Row = Pick<KnowledgeEntry, "id" | "category" | "kind" | "title" | "content" | "source_url" | "pinned" | "priority"> & {
  lexical: number;
  trigram: number;
  embedding: number[] | null;
};

const MAX_PINNED = 3;
const CHAR_BUDGET = 14_000;

/**
 * Finds the knowledge entries relevant to `query`. Uses multilingual embeddings when the AI
 * provider is configured (so a Dari or Pashto question matches English entries), plus Postgres
 * full-text and trigram matching, which also work without any AI provider.
 */
export async function retrieveKnowledge(query: string, options: { limit?: number; useEmbeddings?: boolean } = {}) {
  const terms = queryTerms(query);
  const tsQuery = toTsQuery(terms);
  const q = query.slice(0, 500);

  let queryVector: number[] | null = null;
  let embeddingError: string | null = null;
  if (options.useEmbeddings !== false && env.openaiKey()) {
    try {
      queryVector = (await embedTexts([q])).vectors[0];
    } catch (error) {
      embeddingError = error instanceof Error ? error.message : "embedding failed";
    }
  }

  const rows = await sql<Row[]>`
    select id, category, kind, title, content, source_url, pinned, priority,
      case when ${tsQuery}::text is null then 0
           else ts_rank_cd(search_vector, to_tsquery('simple', ${tsQuery ?? ""}), 32) end as lexical,
      greatest(similarity(title, ${q}), word_similarity(${q}, title || ' ' || content)) as trigram,
      case when ${queryVector !== null} then embedding else null end as embedding
    from knowledge_entries
    where is_active`;

  const ranked = rankCandidates(
    rows.map((row) => ({
      id: row.id,
      lexical: Number(row.lexical) || 0,
      trigram: Number(row.trigram) || 0,
      semantic: queryVector && row.embedding ? cosine(queryVector, row.embedding.map(Number)) : null,
      pinned: row.pinned,
      priority: row.priority,
    })),
    options.limit ?? 6,
  );

  const byId = new Map(rows.map((row) => [row.id, row]));
  const results: RetrievedEntry[] = [];
  let budget = CHAR_BUDGET;
  const push = (row: Row, score: number, reason: RetrievedEntry["reason"]) => {
    if (results.some((r) => r.id === row.id) || budget - row.content.length < 0) return;
    budget -= row.content.length;
    const { id, category, kind, title, content, source_url, pinned } = row;
    results.push({ id, category, kind, title, content, source_url, pinned, score, reason });
  };
  for (const item of ranked) push(byId.get(item.id)!, item.score, "matched");
  rows
    .filter((row) => row.pinned)
    .sort((a, b) => b.priority - a.priority)
    .slice(0, MAX_PINNED)
    .forEach((row) => push(row, 0, "pinned"));

  return { entries: results, semantic: queryVector !== null, embeddingError, terms };
}
