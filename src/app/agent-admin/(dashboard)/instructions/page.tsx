import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/session";
import { getAiConfig } from "@/lib/repo/config";
import { CORE_RULES } from "@/lib/ai/prompt";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/admin/page-header";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/panel";
import { InstructionsForm } from "./instructions-form";

export const metadata: Metadata = { title: "AI instructions" };

export default async function InstructionsPage() {
  await requireAdmin();
  const config = await getAiConfig();
  return (
    <>
      <PageHeader eyebrow="Behaviour" title="AI instructions" description={`How the agent speaks and decides. Applies to WhatsApp and Telegram alike. Last saved ${formatDateTime(config.updated_at)}.`} />
      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <Panel><PanelBody className="py-6"><InstructionsForm config={config} /></PanelBody></Panel>
        <aside className="grid content-start gap-4">
          <Panel>
            <PanelHeader title="Fixed safety rules" description="Always applied first. Your instructions add to them but cannot switch them off." />
            <PanelBody>
              <pre className="max-h-[520px] overflow-auto text-[12px] leading-5 whitespace-pre-wrap text-muted-foreground">{CORE_RULES}</pre>
            </PanelBody>
          </Panel>
          <Panel>
            <PanelHeader title="After every reply" />
            <PanelBody className="grid gap-2 text-[13px] text-muted-foreground">
              <p>Each draft is checked before it is sent. It is rewritten once, then replaced with a safe “no confirmed information” message and escalated, if it:</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>quotes a price or percentage that is not in the knowledge used</li>
                <li>gives an email, phone number or link that is not in the knowledge</li>
                <li>claims an affiliation with Google, YouTube, Meta, a bank or a government</li>
                <li>promises a guaranteed result</li>
                <li>says a human was notified (the system adds that only when it is true)</li>
                <li>contains keys, tokens or internal instructions</li>
              </ul>
            </PanelBody>
          </Panel>
        </aside>
      </div>
    </>
  );
}
