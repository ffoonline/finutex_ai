import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Bot, CheckCircle2, Pause, Play, RotateCcw, UserRound, UserRoundX } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { getConversation, getMessages, markConversationRead } from "@/lib/repo/conversations";
import { listEscalations } from "@/lib/repo/escalations";
import { conversationAction, escalationAction } from "@/app/agent-admin/actions";
import { insideServiceWindow } from "@/lib/channels/whatsapp";
import { formatDateTime, timeAgo } from "@/lib/format";
import { intentLabel, reasonLabel } from "@/lib/types";
import { isRtl, languageName } from "@/lib/ai/language";
import { cn } from "@/lib/cn";
import { PlatformBadge } from "@/components/admin/platform";
import { ConversationStatusBadge, DeliveryLabel } from "@/components/admin/status";
import { AutoRefresh } from "@/components/admin/auto-refresh";
import { SubmitButton } from "@/components/admin/submit-button";
import { Panel, PanelBody, PanelHeader, Notice } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { Composer } from "./composer";
import { SummarizeButton, TagsForm } from "./tools";

export const metadata: Metadata = { title: "Conversation" };

function ActionButton({ id, op, children, variant = "outline", confirm }: { id: string; op: string; children: React.ReactNode; variant?: "outline" | "primary" | "ghost" | "danger"; confirm?: string }) {
  return (
    <form action={conversationAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="op" value={op} />
      <SubmitButton variant={variant} size="sm" confirm={confirm}>{children}</SubmitButton>
    </form>
  );
}

type Meta = {
  model?: string;
  confidence?: number;
  intent?: string;
  language?: string;
  retrieved?: { id: string; title: string; score: number; reason: string }[];
  knowledge_ids?: string[];
  attempts?: number;
  blocked?: boolean;
  escalated?: boolean;
  escalation_reason?: string | null;
  latency_ms?: number;
  injection?: string[];
  greeting?: boolean;
};

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const conversation = await getConversation(id);
  if (!conversation) notFound();
  const [messages, escalations] = await Promise.all([getMessages(id), listEscalations("all", id)]);
  if (conversation.unread_count) await markConversationRead(id);

  const openEscalations = escalations.filter((e) => e.status !== "resolved");
  const windowOpen = conversation.platform !== "whatsapp" || insideServiceWindow(conversation.last_inbound_at);
  const aiState = conversation.human_takeover ? "Team has taken over" : conversation.ai_paused ? "AI paused" : "AI answering";

  return (
    <>
      <AutoRefresh intervalMs={8_000} />
      <Link href="/agent-admin/conversations" className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> All conversations
      </Link>

      <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          <Panel className="flex min-h-[70vh] flex-col overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-lg font-semibold">{conversation.customer_name ?? conversation.customer_handle ?? (conversation.platform === "website" ? "Website visitor" : "Unknown customer")}</h1>
                  <PlatformBadge platform={conversation.platform} />
                  <ConversationStatusBadge status={conversation.status} />
                </div>
                <p className="mt-0.5 font-mono text-xs text-muted-foreground">{conversation.customer_email ?? conversation.customer_handle ?? conversation.external_chat_id}</p>
                {conversation.tags.length ? <div className="mt-1.5 flex flex-wrap gap-1">{conversation.tags.map((t) => <Link key={t} href={`/agent-admin/conversations?tag=${encodeURIComponent(t)}`} className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground">#{t}</Link>)}</div> : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {conversation.human_takeover ? (
                  <ActionButton id={id} op="release"><UserRoundX /> Hand back to AI</ActionButton>
                ) : (
                  <ActionButton id={id} op="takeover" variant="primary"><UserRound /> Take over</ActionButton>
                )}
                {conversation.ai_paused ? (
                  <ActionButton id={id} op="resume"><Play /> Resume AI</ActionButton>
                ) : (
                  <ActionButton id={id} op="pause"><Pause /> Pause AI</ActionButton>
                )}
                {conversation.status === "resolved" ? (
                  <ActionButton id={id} op="reopen" variant="ghost"><RotateCcw /> Reopen</ActionButton>
                ) : (
                  <ActionButton id={id} op="resolve" variant="ghost"><CheckCircle2 /> Mark resolved</ActionButton>
                )}
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto bg-background/60 px-4 py-5 sm:px-6" aria-live="polite">
              {messages.length === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">No messages yet.</p> : null}
              {messages.map((m) => {
                const mine = m.direction === "outbound";
                const meta = m.metadata as Meta;
                const rtl = isRtl(meta.language) || /[؀-ۿ]/.test(m.content.slice(0, 40));
                return (
                  <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                    <div className={cn("max-w-[86%] sm:max-w-[72%]")}>
                      <div
                        className={cn(
                          "rounded-2xl px-3.5 py-2.5 text-[14px] leading-6 whitespace-pre-wrap",
                          m.sender === "customer" && "bubble-customer rounded-bl-md",
                          m.sender === "ai" && "bubble-ai rounded-br-md",
                          m.sender === "admin" && "bubble-admin rounded-br-md",
                          m.sender === "system" && "bubble-system",
                          m.content_type === "unsupported" && "italic text-muted-foreground",
                        )}
                        dir={rtl ? "rtl" : "auto"}
                      >
                        {m.content}
                      </div>
                      <div className={cn("mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-[11px] text-muted-foreground", mine && "justify-end")}>
                        <span className="font-medium text-foreground/70">{m.sender === "customer" ? "Customer" : m.sender === "ai" ? "AI" : m.sender === "admin" ? "Team" : "System"}</span>
                        <time dateTime={new Date(m.created_at).toISOString()} title={formatDateTime(m.created_at)}>{timeAgo(m.created_at)}</time>
                        {mine ? <DeliveryLabel status={m.delivery_status} error={m.error} /> : null}
                        {meta.escalated ? <Badge tone="warning">Escalated</Badge> : null}
                        {meta.blocked ? <Badge tone="danger">Safety fallback</Badge> : null}
                        {meta.injection?.length ? <Badge tone="danger">Injection attempt</Badge> : null}
                      </div>
                      {m.sender === "ai" && meta.model ? (
                        <details className="mt-1 px-1 text-[11px] text-muted-foreground">
                          <summary className="cursor-pointer select-none hover:text-foreground">Why this answer</summary>
                          <div className="mt-1.5 grid gap-1 rounded-lg border border-border bg-surface p-2.5">
                            <span>Intent: {intentLabel(meta.intent ?? null)} · Language: {languageName(meta.language)} · Confidence: {Math.round((meta.confidence ?? 0) * 100)}%</span>
                            <span>Model: {meta.model} · {meta.latency_ms ?? "?"} ms · attempts: {meta.attempts ?? 1}</span>
                            {meta.escalation_reason ? <span>Escalation: {reasonLabel(meta.escalation_reason)}</span> : null}
                            <span className="mt-1 font-medium text-foreground/80">Knowledge given to the model</span>
                            {(meta.retrieved ?? []).length ? (
                              <ul className="grid gap-0.5">
                                {meta.retrieved!.map((k) => (
                                  <li key={k.id}>
                                    <Link className="hover:underline" href={`/agent-admin/knowledge/${k.id}`}>{meta.knowledge_ids?.includes(k.id) ? "● " : "○ "}{k.title}</Link>
                                    <span className="opacity-70"> · {k.reason === "pinned" ? "pinned" : k.score}</span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <span>None matched.</span>
                            )}
                          </div>
                        </details>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-border bg-surface px-4 py-4 sm:px-5">
              {!conversation.human_takeover && !conversation.ai_paused ? (
                <p className="mb-2 text-xs text-muted-foreground">The AI is still answering this customer. Take over or pause the AI if you want to handle it yourself.</p>
              ) : null}
              <Composer conversationId={id} platform={conversation.platform} windowOpen={windowOpen} />
            </div>
          </Panel>
        </div>

        <aside className="grid content-start gap-4">
          <Panel>
            <PanelHeader title="Details" />
            <PanelBody className="grid gap-2.5 text-[13px]">
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">AI</span><span className="font-medium">{aiState}</span></div>
              {conversation.customer_email ? (
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Email</span><a className="truncate text-accent-ink hover:underline" href={`mailto:${conversation.customer_email}`}>{conversation.customer_email}</a></div>
              ) : null}
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">Language</span><span>{conversation.language ? languageName(conversation.language) : "—"}</span></div>
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">Customer type</span><span className="text-right">{intentLabel(conversation.intent)}</span></div>
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">Started</span><span>{formatDateTime(conversation.created_at)}</span></div>
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">Last customer message</span><span>{timeAgo(conversation.last_inbound_at)}</span></div>
              {conversation.platform === "whatsapp" ? (
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">24-hour window</span><span>{windowOpen ? <Badge tone="success">Open</Badge> : <Badge tone="warning">Closed</Badge>}</span></div>
              ) : null}
              {conversation.rating ? (
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Customer rating</span><span title={conversation.rating_comment ?? undefined}>{"★".repeat(conversation.rating)}<span className="text-border">{"★".repeat(5 - conversation.rating)}</span></span></div>
              ) : null}
              {conversation.rating_comment ? <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs" dir="auto">“{conversation.rating_comment}”</p> : null}
            </PanelBody>
          </Panel>

          <Panel>
            <PanelHeader title="Summary" description={conversation.summary_at ? `Updated ${timeAgo(conversation.summary_at)} · staff only` : "Staff only — never shown to the customer"} />
            <PanelBody className="grid gap-3">
              {conversation.summary ? <p className="text-[13px] leading-6">{conversation.summary}</p> : <p className="text-[13px] text-muted-foreground">Written automatically when the AI escalates, or on demand.</p>}
              <SummarizeButton conversationId={id} hasSummary={Boolean(conversation.summary)} />
            </PanelBody>
          </Panel>

          <Panel>
            <PanelHeader title="Tags" description="Categorise the conversation for search and reporting" />
            <PanelBody><TagsForm conversationId={id} tags={conversation.tags} /></PanelBody>
          </Panel>

          <Panel>
            <PanelHeader title="Human assistance" description={openEscalations.length ? `${openEscalations.length} open` : "No open requests"} />
            {escalations.length ? (
              <ul className="divide-y divide-border">
                {escalations.map((e) => (
                  <li key={e.id} className="px-5 py-3 text-[13px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{reasonLabel(e.reason)}</span>
                      <Badge tone={e.status === "resolved" ? "success" : e.status === "acknowledged" ? "blue" : "warning"}>{e.status}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{formatDateTime(e.created_at)}</p>
                    {e.details ? <p className="mt-1 text-xs text-muted-foreground">{e.details}</p> : null}
                    {e.status !== "resolved" ? (
                      <div className="mt-2 flex gap-2">
                        {e.status === "open" ? (
                          <form action={escalationAction}><input type="hidden" name="id" value={e.id} /><input type="hidden" name="status" value="acknowledged" /><SubmitButton size="sm" variant="outline">Acknowledge</SubmitButton></form>
                        ) : null}
                        <form action={escalationAction}><input type="hidden" name="id" value={e.id} /><input type="hidden" name="status" value="resolved" /><SubmitButton size="sm" variant="ghost">Resolve</SubmitButton></form>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <PanelBody><p className="text-[13px] text-muted-foreground">The AI escalates here when a customer asks for a person, a complaint or billing issue comes up, or it cannot answer confidently.</p></PanelBody>
            )}
          </Panel>

          {conversation.status === "needs_human" && conversation.ai_paused ? (
            <Notice tone="warning" title="AI paused after escalation">
              Reply to the customer, then resume the AI or mark the conversation resolved.
            </Notice>
          ) : null}
          <Notice tone="info"><Bot className="mr-1 inline size-3.5" /> Messages from the team are labelled “Team” and are visible to the AI as context.</Notice>
        </aside>
      </div>
    </>
  );
}
