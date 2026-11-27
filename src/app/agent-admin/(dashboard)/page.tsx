import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Bot, Globe, LifeBuoy, MessageCircle, MessagesSquare, Send, Inbox, Reply } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { overviewStats } from "@/lib/repo/stats";
import { getIntegrations } from "@/lib/repo/config";
import { listEscalations } from "@/lib/repo/escalations";
import { listConversations } from "@/lib/repo/conversations";
import { knowledgeCounts } from "@/lib/repo/knowledge";
import { integrationState, STATE_LABEL } from "@/lib/integration-status";
import { env } from "@/lib/env";
import { formatNumber, timeAgo } from "@/lib/format";
import { reasonLabel } from "@/lib/types";
import { PageHeader } from "@/components/admin/page-header";
import { Panel, PanelBody, PanelHeader, EmptyState } from "@/components/ui/panel";
import { Badge, Dot } from "@/components/ui/badge";
import { PlatformBadge } from "@/components/admin/platform";
import { ConversationStatusBadge } from "@/components/admin/status";
import { ActivityChart } from "@/components/admin/activity-chart";
import { AutoRefresh } from "@/components/admin/auto-refresh";

export const metadata: Metadata = { title: "Overview" };

function Stat({ label, value, icon, href, note }: { label: string; value: number; icon: React.ReactNode; href?: string; note?: string }) {
  const body = (
    <div className="panel h-full px-4 py-4 transition-colors hover:border-brand/30">
      <div className="flex min-h-9 items-start justify-between gap-2 text-muted-foreground [&_svg]:size-4 [&_svg]:shrink-0">
        <span className="text-[13px] leading-[18px]">{label}</span>
        {icon}
      </div>
      <p className="mt-1 font-heading text-[28px] leading-none font-semibold tabular-nums">{formatNumber(value)}</p>
      {note ? <p className="mt-2 text-xs text-muted-foreground">{note}</p> : null}
    </div>
  );
  return href ? <Link href={href} className="block rounded-xl focus-visible:outline-2">{body}</Link> : body;
}

export default async function OverviewPage() {
  await requireAdmin();
  const [stats, integrations, escalations, recent, knowledge] = await Promise.all([
    overviewStats(),
    getIntegrations(),
    listEscalations("open"),
    listConversations({ pageSize: 6 }),
    knowledgeCounts(),
  ]);
  const states = (["whatsapp", "telegram", "website", "ai", "database"] as const).map((id) => integrationState(id, integrations[id]));
  const ai = states.find((s) => s.id === "ai")!;
  const aiLive = ai.state === "connected" || ai.state === "ready";
  const channelsLive = states.filter((s) => (s.id === "telegram" || s.id === "whatsapp" || s.id === "website") && (s.state === "connected" || s.state === "ready")).length;
  const channelState = (id: "whatsapp" | "telegram" | "website") => STATE_LABEL[states.find((s) => s.id === id)!.state];

  return (
    <>
      <AutoRefresh intervalMs={30_000} />
      <PageHeader eyebrow="Overview" title="AI Business Agent" description="One AI engine, one knowledge base and one set of business rules for WhatsApp, Telegram and website live chat." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Conversations" value={stats.conversations.total} icon={<MessagesSquare />} href="/agent-admin/conversations" note={`${stats.conversations.active_24h} active in 24h`} />
        <Stat label="Messages received" value={stats.messages.received} icon={<Inbox />} note={`${stats.messages.received_24h} in 24h`} />
        <Stat label="Messages answered" value={stats.messages.answered_ai + stats.messages.answered_admin} icon={<Reply />} note={`${formatNumber(stats.messages.answered_ai)} AI · ${formatNumber(stats.messages.answered_admin)} team`} />
        <Stat label="Need a human" value={stats.conversations.needs_human} icon={<LifeBuoy />} href="/agent-admin/conversations?status=needs_human" note={`${stats.escalations.open} open escalation${stats.escalations.open === 1 ? "" : "s"}`} />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {([
          { id: "whatsapp", label: "WhatsApp", icon: <MessageCircle />, value: stats.conversations.whatsapp },
          { id: "telegram", label: "Telegram", icon: <Send />, value: stats.conversations.telegram },
          { id: "website", label: "Website chat", icon: <Globe />, value: stats.conversations.website },
        ] as const).map((channel) => (
          <Link key={channel.id} href={`/agent-admin/conversations?platform=${channel.id}`} className="panel flex items-center gap-3 px-4 py-3 transition-colors hover:border-brand/30">
            <span className="grid size-9 place-items-center rounded-xl bg-accent-soft text-accent-ink [&_svg]:size-4">{channel.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] text-muted-foreground">{channel.label}</span>
              <span className="font-heading text-xl font-semibold tabular-nums">{formatNumber(channel.value)}</span>
            </span>
            <Badge tone={channelState(channel.id).tone}>{channelState(channel.id).label}</Badge>
          </Link>
        ))}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Panel>
          <PanelHeader title="Message activity" description="Last 14 days, UTC" />
          <PanelBody>
            <ActivityChart data={stats.daily} />
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader title="AI activity" action={<Badge tone={aiLive && channelsLive ? "success" : aiLive ? "blue" : "warning"}><Dot tone={aiLive && channelsLive ? "success" : aiLive ? "blue" : "warning"} pulse={aiLive && channelsLive > 0} />{aiLive && channelsLive ? "Answering" : aiLive ? "Waiting for a channel" : "Not answering"}</Badge>} />
          <PanelBody className="grid gap-3 text-[13px]">
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Model</span><span className="font-mono text-xs">{env.openaiModel()}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Last AI reply</span><span>{timeAgo(stats.lastAiAt)}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">AI replies, 24h</span><span className="tabular-nums">{stats.messages.ai_24h}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">AI tokens, 24h</span><span className="tabular-nums">{formatNumber(stats.messages.tokens_24h)}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Customer rating</span><span className="tabular-nums">{stats.conversations.rated ? `${stats.conversations.avg_rating} / 5 · ${stats.conversations.rated} rated` : "—"}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Paused conversations</span><span className="tabular-nums">{stats.conversations.paused}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Failed deliveries</span><span className="tabular-nums">{stats.messages.failed}</span></div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Errors, 24h</span>
              <Link href="/agent-admin/activity?tab=events&level=error" className={stats.errors24h ? "font-medium text-destructive underline-offset-4 hover:underline" : "tabular-nums"}>{stats.errors24h}</Link>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Knowledge</span>
              <Link href="/agent-admin/knowledge" className="underline-offset-4 hover:underline">{knowledge.active} active · {knowledge.embedded} semantic-indexed</Link>
            </div>
          </PanelBody>
          <div className="border-t border-border px-5 py-4">
            <p className="eyebrow mb-3">Integrations</p>
            <ul className="grid gap-2">
              {states.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 text-[13px]">
                  <span className="capitalize">{s.id === "ai" ? "AI provider" : s.id === "whatsapp" ? "WhatsApp" : s.id === "website" ? "Website chat" : s.id}</span>
                  <Badge tone={STATE_LABEL[s.state].tone}>{STATE_LABEL[s.state].label}</Badge>
                </li>
              ))}
            </ul>
            <Link href="/agent-admin/integrations" className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-accent-ink hover:underline">Manage integrations <ArrowUpRight className="size-3.5" /></Link>
          </div>
        </Panel>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHeader title="Needs human assistance" action={<Link href="/agent-admin/escalations" className="text-[13px] font-medium text-accent-ink hover:underline">View all</Link>} />
          {escalations.length ? (
            <ul className="divide-y divide-border">
              {escalations.slice(0, 6).map((e) => (
                <li key={e.id}>
                  <Link href={`/agent-admin/conversations/${e.conversation_id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-muted/60">
                    <PlatformBadge platform={e.platform} compact />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">{e.customer_name ?? e.customer_handle ?? e.external_chat_id}</p>
                      <p className="truncate text-xs text-muted-foreground">{reasonLabel(e.reason)}</p>
                    </div>
                    <span className="text-xs text-muted-foreground">{timeAgo(e.created_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<LifeBuoy />} title="Nothing waiting" description="Escalated conversations appear here and in the sidebar badge." />
          )}
        </Panel>
        <Panel>
          <PanelHeader title="Latest conversations" action={<Link href="/agent-admin/conversations" className="text-[13px] font-medium text-accent-ink hover:underline">View all</Link>} />
          {recent.items.length ? (
            <ul className="divide-y divide-border">
              {recent.items.map((c) => (
                <li key={c.id}>
                  <Link href={`/agent-admin/conversations/${c.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-muted/60">
                    <PlatformBadge platform={c.platform} compact />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">{c.customer_name ?? c.customer_handle ?? c.external_chat_id}</p>
                      <p className="truncate text-xs text-muted-foreground" dir="auto">{c.last_message_preview ?? "—"}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <ConversationStatusBadge status={c.status} />
                      <span className="text-[11px] text-muted-foreground">{timeAgo(c.last_message_at)}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<Bot />} title="No conversations yet" description="Once WhatsApp or Telegram is connected, customer conversations show up here." />
          )}
        </Panel>
      </div>
    </>
  );
}
