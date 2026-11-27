import type { Metadata } from "next";
import Link from "next/link";
import { ScrollText } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { recentAudit } from "@/lib/repo/audit";
import { recentEvents } from "@/lib/repo/events";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { PageHeader } from "@/components/admin/page-header";
import { Panel, EmptyState } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Activity log" };

const SOURCES = ["", "whatsapp", "telegram", "website", "ai", "auth", "knowledge", "system"];
const LEVELS = ["", "error", "warn", "info"];

export default async function ActivityPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const tab = params.tab === "audit" ? "audit" : "events";
  const source = SOURCES.includes(params.source ?? "") ? params.source || undefined : undefined;
  const level = LEVELS.includes(params.level ?? "") ? params.level || undefined : undefined;
  const [events, audit] = await Promise.all([tab === "events" ? recentEvents({ limit: 150, source, level }) : [], tab === "audit" ? recentAudit(150) : []]);

  const link = (patch: Record<string, string>) => `?${new URLSearchParams({ tab, ...(source && { source }), ...(level && { level }), ...patch }).toString()}`;

  return (
    <>
      <PageHeader eyebrow="Monitoring" title="Activity log" description="System events (webhooks, AI, delivery, safety checks) and an audit trail of every administrator action." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-full border border-border bg-surface p-1">
          {(["events", "audit"] as const).map((t) => (
            <Link key={t} href={`?tab=${t}`} className={cn("rounded-full px-4 py-1.5 text-[13px] font-medium", tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
              {t === "events" ? "System events" : "Admin audit"}
            </Link>
          ))}
        </div>
        {tab === "events" ? (
          <div className="flex flex-wrap gap-1.5 text-[12px]">
            {LEVELS.map((l) => (
              <Link key={l || "all"} href={link({ level: l })} className={cn("rounded-full border px-3 py-1", (level ?? "") === l ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface")}>{l || "All levels"}</Link>
            ))}
            <span className="mx-1 w-px bg-border" />
            {SOURCES.map((s) => (
              <Link key={s || "all"} href={link({ source: s })} className={cn("rounded-full border px-3 py-1", (source ?? "") === s ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface")}>{s || "All sources"}</Link>
            ))}
          </div>
        ) : null}
      </div>

      <Panel className="overflow-hidden">
        {tab === "events" ? (
          events.length ? (
            <ul className="divide-y divide-border font-mono text-[12px]">
              {events.map((e) => (
                <li key={e.id} className="grid gap-1 px-5 py-2.5 sm:grid-cols-[150px_70px_90px_1fr]">
                  <span className="text-muted-foreground">{formatDateTime(e.created_at)}</span>
                  <span><Badge tone={e.level === "error" ? "danger" : e.level === "warn" ? "warning" : "neutral"}>{e.level}</Badge></span>
                  <span className="text-muted-foreground">{e.source}</span>
                  <span className="min-w-0 break-words">
                    <span className="font-semibold">{e.event}</span>
                    {e.message ? <span className="text-muted-foreground"> — {e.message}</span> : null}
                    {e.conversation_id ? <Link className="ml-2 text-accent-ink hover:underline" href={`/agent-admin/conversations/${e.conversation_id}`}>conversation</Link> : null}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<ScrollText />} title="No events" />
          )
        ) : audit.length ? (
          <ul className="divide-y divide-border text-[13px]">
            {audit.map((a) => (
              <li key={a.id} className="grid gap-1 px-5 py-2.5 sm:grid-cols-[150px_200px_1fr]">
                <span className="font-mono text-[12px] text-muted-foreground">{formatDateTime(a.created_at)}</span>
                <span className="truncate">{a.email ?? "—"}</span>
                <span className="min-w-0 break-words">
                  <span className="font-medium">{a.action.replaceAll("_", " ")}</span>
                  {a.target_type ? <span className="text-muted-foreground"> · {a.target_type}{a.target_id ? ` ${a.target_id.slice(0, 8)}` : ""}</span> : null}
                  {a.ip ? <span className="text-muted-foreground"> · {a.ip}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<ScrollText />} title="No admin activity yet" />
        )}
      </Panel>
    </>
  );
}
