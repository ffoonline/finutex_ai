import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, Pin, Plus, Search } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { knowledgeCounts, listKnowledge } from "@/lib/repo/knowledge";
import { toggleKnowledgeAction } from "@/app/agent-admin/actions";
import { env } from "@/lib/env";
import { timeAgo } from "@/lib/format";
import { categoryLabel, kindLabel, KNOWLEDGE_CATEGORIES } from "@/lib/types";
import { cn } from "@/lib/cn";
import { PageHeader } from "@/components/admin/page-header";
import { Panel, EmptyState, Notice } from "@/components/ui/panel";
import { Input, Select } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { ReindexButton } from "./reindex-button";

export const metadata: Metadata = { title: "Knowledge base" };

type Search = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function KnowledgePage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireAdmin();
  const params = await searchParams;
  const q = one(params.q).slice(0, 100);
  const category = one(params.category);
  const status = one(params.status);
  const [entries, counts, all] = await Promise.all([listKnowledge({ q, category, status }), knowledgeCounts(), listKnowledge()]);
  const perCategory = new Map<string, number>();
  for (const entry of all) perCategory.set(entry.category, (perCategory.get(entry.category) ?? 0) + 1);

  return (
    <>
      <PageHeader
        eyebrow="Knowledge"
        title="Knowledge base"
        description="The only source of FINUTEX facts the AI may use. If something is not here, the AI says it has no confirmed information and offers a human."
        actions={
          <>
            <ReindexButton />
            <Link href="/agent-admin/knowledge/new" className={buttonClass("primary", "md")}><Plus /> New entry</Link>
          </>
        }
      />

      {one(params.deleted) ? <Notice tone="success" className="mb-4">Entry deleted.</Notice> : null}
      {!env.openaiKey() ? (
        <Notice tone="info" className="mb-4" title="Keyword retrieval is active">
          Semantic (cross-language) retrieval switches on once OPENAI_API_KEY is set and the knowledge is re-indexed.
        </Notice>
      ) : counts.embedded < counts.active ? (
        <Notice tone="warning" className="mb-4" title={`${counts.active - counts.embedded} active entries are not semantic-indexed`}>
          Click “Re-index knowledge” so Dari and Pashto questions can match them.
        </Notice>
      ) : null}

      <div className="mb-4 flex flex-wrap gap-2">
        <Link href="/agent-admin/knowledge" className={cn("rounded-full border px-3 py-1 text-[12px] font-medium", !category ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface hover:border-brand/40")}>All · {counts.total}</Link>
        {KNOWLEDGE_CATEGORIES.map((c) => (
          <Link key={c.id} href={`?category=${c.id}`} className={cn("rounded-full border px-3 py-1 text-[12px] font-medium", category === c.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface hover:border-brand/40")}>
            {c.label} · {perCategory.get(c.id) ?? 0}
          </Link>
        ))}
      </div>

      <form className="mb-4 flex flex-wrap items-center gap-2" role="search">
        {category ? <input type="hidden" name="category" value={category} /> : null}
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input name="q" defaultValue={q} placeholder="Search titles, content and keywords" className="pl-9" aria-label="Search knowledge" />
        </div>
        <Select name="status" defaultValue={status} className="w-40" aria-label="Status">
          <option value="">Active & inactive</option>
          <option value="active">Active only</option>
          <option value="inactive">Inactive only</option>
        </Select>
        <button type="submit" className={buttonClass("primary", "md")}>Search</button>
      </form>

      <Panel className="overflow-hidden">
        {entries.length ? (
          <ul className="divide-y divide-border">
            {entries.map((entry) => (
              <li key={entry.id} className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5", !entry.is_active && "opacity-60")}>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {entry.pinned ? <Pin className="size-3.5 text-accent-ink" aria-label="Pinned" /> : null}
                    <Link href={`/agent-admin/knowledge/${entry.id}`} className="truncate text-sm font-semibold hover:underline">{entry.title}</Link>
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-[13px] text-muted-foreground">{entry.content}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <Badge tone="blue">{categoryLabel(entry.category)}</Badge>
                    <Badge tone="outline">{kindLabel(entry.kind)}</Badge>
                    {entry.language !== "any" ? <Badge tone="outline">{entry.language.toUpperCase()}</Badge> : null}
                    {entry.embedded_at ? <Badge tone="success">Semantic</Badge> : <Badge tone="neutral">Keyword only</Badge>}
                    <span className="text-[11px] text-muted-foreground">Updated {timeAgo(entry.updated_at)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <form action={toggleKnowledgeAction}>
                    <input type="hidden" name="id" value={entry.id} />
                    <input type="hidden" name="field" value="is_active" />
                    <input type="hidden" name="value" value={String(!entry.is_active)} />
                    <button type="submit" className={buttonClass("ghost", "sm")}>{entry.is_active ? "Deactivate" : "Activate"}</button>
                  </form>
                  <Link href={`/agent-admin/knowledge/${entry.id}`} className={buttonClass("outline", "sm")}>Edit</Link>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<BookOpen />} title="No entries found" description={q || category ? "Try another search or category." : "Run `npm run db:seed` to import the FINUTEX website content, or add an entry."} action={<Link href="/agent-admin/knowledge/new" className={buttonClass("primary", "sm")}><Plus /> New entry</Link>} />
        )}
      </Panel>
    </>
  );
}
