import type { Metadata } from "next";
import Link from "next/link";
import { MessagesSquare, PauseCircle, Search, UserRound } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { listConversations } from "@/lib/repo/conversations";
import { timeAgo } from "@/lib/format";
import { intentLabel } from "@/lib/types";
import { PageHeader } from "@/components/admin/page-header";
import { PlatformBadge } from "@/components/admin/platform";
import { ConversationStatusBadge } from "@/components/admin/status";
import { AutoRefresh } from "@/components/admin/auto-refresh";
import { Panel, EmptyState } from "@/components/ui/panel";
import { Input, Select } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "Conversations" };

type Search = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function ConversationsPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireAdmin();
  const params = await searchParams;
  const q = one(params.q).slice(0, 100);
  const platform = one(params.platform);
  const status = one(params.status);
  const tag = one(params.tag).slice(0, 40);
  const page = Math.max(1, Number(one(params.page)) || 1);
  const { items, total, pageSize } = await listConversations({ q, platform, status, tag, page });
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const qs = (patch: Record<string, string | number>) => {
    const next = new URLSearchParams({ ...(q && { q }), ...(platform && { platform }), ...(status && { status }), ...(tag && { tag }), page: String(page) });
    for (const [k, v] of Object.entries(patch)) next.set(k, String(v));
    return `?${next.toString()}`;
  };

  return (
    <>
      <AutoRefresh intervalMs={15_000} />
      <PageHeader eyebrow="Inbox" title="Conversations" description="Every WhatsApp, Telegram and website chat conversation, newest activity first." />

      <form className="mb-4 flex flex-wrap items-center gap-2" role="search">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input name="q" defaultValue={q} placeholder="Search name, number, username or message text" className="pl-9" aria-label="Search conversations" />
        </div>
        <Select name="platform" defaultValue={platform} aria-label="Platform" className="w-40">
          <option value="">All platforms</option>
          <option value="whatsapp">WhatsApp</option>
          <option value="telegram">Telegram</option>
          <option value="website">Website chat</option>
        </Select>
        <Select name="status" defaultValue={status} aria-label="Status" className="w-44">
          <option value="">All statuses</option>
          <option value="open">Open</option>
          <option value="needs_human">Needs human</option>
          <option value="paused">AI paused / taken over</option>
          <option value="resolved">Resolved</option>
        </Select>
        {tag ? <input type="hidden" name="tag" value={tag} /> : null}
        <button type="submit" className={buttonClass("primary", "md")}>Filter</button>
        {q || platform || status || tag ? <Link href="/agent-admin/conversations" className={buttonClass("ghost", "md")}>Clear{tag ? ` #${tag}` : ""}</Link> : null}
      </form>

      <Panel className="overflow-hidden">
        {items.length ? (
          <ul className="divide-y divide-border">
            {items.map((c) => (
              <li key={c.id}>
                <Link href={`/agent-admin/conversations/${c.id}`} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 hover:bg-muted/50">
                  <PlatformBadge platform={c.platform} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold">{c.customer_name ?? c.customer_handle ?? (c.platform === "website" ? "Website visitor" : "Unknown customer")}</span>
                      <span className="font-mono text-[11px] text-muted-foreground">{c.customer_email ?? c.customer_handle ?? c.external_chat_id.slice(0, 16)}</span>
                      {c.unread_count > 0 ? <Badge tone="navy">{c.unread_count} new</Badge> : null}
                    </div>
                    <p className="mt-0.5 truncate text-[13px] text-muted-foreground" dir="auto">{c.last_message_preview ?? "—"}</p>
                    {c.tags.length ? (
                      <div className="mt-1 flex flex-wrap gap-1">{c.tags.slice(0, 4).map((t) => <span key={t} className="rounded-full bg-muted px-2 py-0.5 text-[10.5px] text-muted-foreground">#{t}</span>)}</div>
                    ) : null}
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <div className="flex items-center gap-1.5">
                      {c.human_takeover ? <Badge tone="outline"><UserRound /> Team</Badge> : c.ai_paused ? <Badge tone="outline"><PauseCircle /> AI paused</Badge> : null}
                      <ConversationStatusBadge status={c.status} />
                    </div>
                    <span className="text-[11px] text-muted-foreground">{timeAgo(c.last_message_at)}{c.intent ? ` · ${intentLabel(c.intent)}` : ""}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<MessagesSquare />} title={q || platform || status || tag ? "No conversations match" : "No conversations yet"} description={q || platform || status || tag ? "Try a different search or filter." : "Switch on WhatsApp, Telegram or website chat on the Integrations page to start receiving messages."} />
        )}
      </Panel>

      {pages > 1 ? (
        <nav className="mt-4 flex items-center justify-between text-[13px] text-muted-foreground" aria-label="Pagination">
          <span>{total} conversations · page {page} of {pages}</span>
          <div className="flex gap-2">
            {page > 1 ? <Link className={buttonClass("outline", "sm")} href={qs({ page: page - 1 })}>Previous</Link> : null}
            {page < pages ? <Link className={buttonClass("outline", "sm")} href={qs({ page: page + 1 })}>Next</Link> : null}
          </div>
        </nav>
      ) : null}
    </>
  );
}
