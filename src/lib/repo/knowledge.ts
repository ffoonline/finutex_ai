import "server-only";
import { sql } from "@/lib/db";
import type { KnowledgeCategory, KnowledgeEntry, KnowledgeKind } from "@/lib/types";

export type KnowledgeInput = {
  category: KnowledgeCategory;
  kind: KnowledgeKind;
  title: string;
  content: string;
  keywords: string[];
  language: "any" | "en" | "fa" | "ps";
  source_url: string | null;
  is_active: boolean;
  pinned: boolean;
  priority: number;
};

const columns = () => sql`id, slug, category, kind, title, content, keywords, language, source_url, is_active, pinned, priority, embedded_at, updated_at, created_at`;

export async function listKnowledge(filters: { q?: string; category?: string; status?: string } = {}) {
  const q = filters.q?.trim() || null;
  const like = `%${(q ?? "").replace(/[\\%_]/g, "\\$&")}%`;
  const category = filters.category || null;
  const active = filters.status === "active" ? true : filters.status === "inactive" ? false : null;
  return sql<KnowledgeEntry[]>`
    select ${columns()} from knowledge_entries
    where (${category}::text is null or category = ${category})
      and (${active}::boolean is null or is_active = ${active})
      and (${q}::text is null or title ilike ${like} or content ilike ${like}
           or array_to_string(keywords, ' ') ilike ${like})
    order by pinned desc, category, priority desc, title
    limit 500`;
}

export async function getKnowledge(id: string) {
  const rows = await sql<KnowledgeEntry[]>`select ${columns()} from knowledge_entries where id = ${id}`;
  return rows[0] ?? null;
}

export async function createKnowledge(input: KnowledgeInput, adminId: string) {
  const rows = await sql<{ id: string }[]>`
    insert into knowledge_entries (category, kind, title, content, keywords, language, source_url, is_active, pinned, priority, created_by, updated_by)
    values (${input.category}, ${input.kind}, ${input.title}, ${input.content}, ${input.keywords}, ${input.language},
            ${input.source_url}, ${input.is_active}, ${input.pinned}, ${input.priority}, ${adminId}, ${adminId})
    returning id`;
  return rows[0].id;
}

export async function updateKnowledge(id: string, input: KnowledgeInput, adminId: string) {
  await sql`
    update knowledge_entries set
      category = ${input.category}, kind = ${input.kind}, title = ${input.title}, content = ${input.content},
      keywords = ${input.keywords}, language = ${input.language}, source_url = ${input.source_url},
      is_active = ${input.is_active}, pinned = ${input.pinned}, priority = ${input.priority},
      embedding = null, embedding_model = null, embedded_at = null,
      updated_by = ${adminId}, updated_at = now()
    where id = ${id}`;
}

export async function deleteKnowledge(id: string) {
  await sql`delete from knowledge_entries where id = ${id}`;
}

export async function setKnowledgeEmbedding(id: string, vector: number[], model: string) {
  await sql`update knowledge_entries set embedding = ${vector}::real[], embedding_model = ${model}, embedded_at = now() where id = ${id}`;
}

export async function knowledgeNeedingEmbedding(limit = 64) {
  return sql<{ id: string; title: string; content: string; keywords: string[] }[]>`
    select id, title, content, keywords from knowledge_entries
    where is_active and embedding is null
    order by updated_at desc
    limit ${limit}`;
}

export async function knowledgeCounts() {
  const rows = await sql<{ total: number; active: number; embedded: number }[]>`
    select count(*)::int as total,
           count(*) filter (where is_active)::int as active,
           count(*) filter (where is_active and embedding is not null)::int as embedded
    from knowledge_entries`;
  return rows[0];
}

export function embeddingText(entry: { title: string; content: string; keywords: string[] }) {
  return `${entry.title}\n${entry.keywords.join(", ")}\n${entry.content}`.slice(0, 8000);
}
