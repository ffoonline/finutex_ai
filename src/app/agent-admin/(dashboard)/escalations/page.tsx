import type { Metadata } from "next";
import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { listEscalations } from "@/lib/repo/escalations";
import { escalationAction } from "@/app/agent-admin/actions";
import { formatDateTime, timeAgo } from "@/lib/format";
import { reasonLabel } from "@/lib/types";
import { cn } from "@/lib/cn";
import { PageHeader } from "@/components/admin/page-header";
import { PlatformBadge } from "@/components/admin/platform";
import { SubmitButton } from "@/components/admin/submit-button";
import { AutoRefresh } from "@/components/admin/auto-refresh";
import { Panel, EmptyState } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Human assistance" };

export default async function EscalationsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdmin();
  const { status: raw } = await searchParams;
  const status = raw === "resolved" || raw === "all" ? raw : "open";
  const rows = await listEscalations(status);
  const tabs = [
    { id: "open", label: "Open" },
    { id: "resolved", label: "Resolved" },
    { id: "all", label: "All" },
  ];

  return (
    <>
      <AutoRefresh intervalMs={15_000} />
      <PageHeader
        eyebrow="Human handoff"
        title="Human assistance"
        description="Conversations the AI handed to the team. The customer is only told the team was notified after the request is stored here."
      />
      <div className="mb-4 inline-flex rounded-full border border-border bg-surface p-1" role="tablist">
        {tabs.map((tab) => (
          <Link key={tab.id} href={`?status=${tab.id}`} role="tab" aria-selected={status === tab.id} className={cn("rounded-full px-4 py-1.5 text-[13px] font-medium", status === tab.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
            {tab.label}
          </Link>
        ))}
      </div>
      <Panel className="overflow-hidden">
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13px]">
              <thead className="border-b border-border text-xs text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Customer</th>
                  <th className="px-3 py-3 font-medium">Reason</th>
                  <th className="px-3 py-3 font-medium">Raised</th>
                  <th className="px-3 py-3 font-medium">Alert</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((e) => (
                  <tr key={e.id} className="align-top">
                    <td className="px-5 py-3">
                      <Link href={`/agent-admin/conversations/${e.conversation_id}`} className="flex items-center gap-2 font-medium hover:underline">
                        <PlatformBadge platform={e.platform} compact />
                        {e.customer_name ?? e.customer_handle ?? (e.platform === "website" ? "Website visitor" : e.external_chat_id)}
                      </Link>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-medium">{reasonLabel(e.reason)}</p>
                      {e.details ? <p className="mt-0.5 max-w-xs text-xs text-muted-foreground">{e.details}</p> : null}
                      {e.summary ? <p className="mt-1 max-w-sm rounded-lg bg-muted/60 px-2.5 py-1.5 text-xs leading-5">{e.summary}</p> : null}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap" title={formatDateTime(e.created_at)}>{timeAgo(e.created_at)}</td>
                    <td className="px-3 py-3 text-xs text-muted-foreground">
                      Dashboard ✓{e.external_notified === true ? " · Telegram ✓" : e.external_notified === false ? <span className="text-destructive" title={e.notify_error ?? undefined}> · Telegram failed</span> : null}
                    </td>
                    <td className="px-3 py-3"><Badge tone={e.status === "resolved" ? "success" : e.status === "acknowledged" ? "blue" : "warning"}>{e.status}</Badge></td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-2">
                        {e.status === "open" ? (
                          <form action={escalationAction}><input type="hidden" name="id" value={e.id} /><input type="hidden" name="status" value="acknowledged" /><SubmitButton size="sm" variant="outline">Acknowledge</SubmitButton></form>
                        ) : null}
                        {e.status !== "resolved" ? (
                          <form action={escalationAction}><input type="hidden" name="id" value={e.id} /><input type="hidden" name="status" value="resolved" /><SubmitButton size="sm" variant="ghost">Resolve</SubmitButton></form>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<LifeBuoy />} title={status === "open" ? "No open requests" : "Nothing here yet"} description="When the AI escalates a conversation it appears here with the reason." />
        )}
      </Panel>
    </>
  );
}
