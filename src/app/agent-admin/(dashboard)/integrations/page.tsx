import type { Metadata } from "next";
import Link from "next/link";
import { Bot, Database, Globe, MessageCircle, Send } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { getIntegrations } from "@/lib/repo/config";
import { toggleIntegrationAction } from "@/app/agent-admin/actions";
import { integrationState, STATE_LABEL } from "@/lib/integration-status";
import { env, maskSecret } from "@/lib/env";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/admin/page-header";
import { SubmitButton } from "@/components/admin/submit-button";
import { Panel, Notice } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { TestButton, TelegramWebhookButton, CopyField } from "./client";

export const metadata: Metadata = { title: "Integrations" };

type Var = { name: string; value: string; secret?: boolean; optional?: boolean };

function VarList({ vars }: { vars: Var[] }) {
  return (
    <dl className="grid gap-1.5 text-[12.5px]">
      {vars.map((v) => (
        <div key={v.name} className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 px-3 py-1.5">
          <dt className="font-mono text-[11.5px]">{v.name}</dt>
          <dd className="truncate text-right">
            {v.value ? (
              <span className="font-mono text-[11.5px] text-foreground/80">{v.secret ? maskSecret(v.value) : v.value}</span>
            ) : v.optional ? (
              <span className="text-muted-foreground">optional · not set</span>
            ) : (
              <span className="font-medium text-warning">missing</span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Card({
  id,
  title,
  icon,
  state,
  vars,
  children,
  toggle,
}: {
  id: "whatsapp" | "telegram" | "website" | "ai" | "database";
  title: string;
  icon: React.ReactNode;
  state: ReturnType<typeof integrationState>;
  vars: Var[];
  children?: React.ReactNode;
  toggle?: boolean;
}) {
  const label = STATE_LABEL[state.state];
  return (
    <Panel className="flex flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl border border-border bg-accent-soft text-accent-ink [&_svg]:size-5">{icon}</span>
          <div>
            <h2 className="text-[15px] font-semibold">{title}</h2>
            <Badge tone={label.tone} className="mt-1">{label.label}</Badge>
          </div>
        </div>
        {toggle ? (
          <form action={toggleIntegrationAction}>
            <input type="hidden" name="integration" value={id} />
            <input type="hidden" name="enabled" value={String(!state.enabled)} />
            <SubmitButton size="sm" variant={state.enabled ? "outline" : "primary"} confirm={state.enabled ? `Switch off automatic ${title} replies?` : undefined}>
              {state.enabled ? "Switch off" : "Switch on"}
            </SubmitButton>
          </form>
        ) : null}
      </div>
      <div className="grid flex-1 content-start gap-4 px-5 py-4">
        <VarList vars={vars} />
        {children}
        <div className="grid gap-1 text-xs text-muted-foreground">
          <span>Last success: {formatDateTime(state.lastOkAt)}</span>
          {state.lastError ? <span className="text-destructive">Last error ({formatDateTime(state.lastErrorAt)}): {state.lastError}</span> : null}
          {state.hint ? <span className="rounded-lg border border-border bg-muted px-3 py-2 text-foreground">How to fix: {state.hint}</span> : null}
        </div>
      </div>
      <div className="border-t border-border px-5 py-3">
        <TestButton integration={id} disabled={state.missing.length > 0} />
      </div>
    </Panel>
  );
}

export default async function IntegrationsPage() {
  await requireAdmin();
  const rows = await getIntegrations();
  const base = env.appBaseUrl();
  const s = {
    whatsapp: integrationState("whatsapp", rows.whatsapp),
    telegram: integrationState("telegram", rows.telegram),
    website: integrationState("website", rows.website),
    ai: integrationState("ai", rows.ai),
    database: integrationState("database", rows.database),
  };
  const tgSettings = (rows.telegram?.settings ?? {}) as { bot_username?: string; webhook_url?: string };
  const waSettings = (rows.whatsapp?.settings ?? {}) as { display_phone_number?: string; verified_name?: string };

  return (
    <>
      <PageHeader
        eyebrow="Connections"
        title="Integrations"
        description="Credentials live only in server environment variables (Vercel → Settings → Environment Variables). They are never sent to the browser; only the last four characters are shown here."
      />
      {!base ? <Notice tone="warning" className="mb-5" title="APP_BASE_URL is not set">Set it to this deployment&apos;s public address (for example https://agent.finutex.com) so webhook URLs can be shown and registered.</Notice> : null}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card
          id="whatsapp"
          title="WhatsApp Business Cloud API"
          icon={<MessageCircle />}
          state={s.whatsapp}
          toggle
          vars={[
            { name: "WHATSAPP_ACCESS_TOKEN", value: env.whatsappToken(), secret: true },
            { name: "WHATSAPP_PHONE_NUMBER_ID", value: env.whatsappPhoneNumberId() },
            { name: "WHATSAPP_VERIFY_TOKEN", value: env.whatsappVerifyToken(), secret: true },
            { name: "WHATSAPP_APP_SECRET", value: env.whatsappAppSecret(), secret: true },
            { name: "META_GRAPH_API_VERSION", value: env.graphApiVersion() },
          ]}
        >
          <div className="grid gap-2 text-[13px]">
            <p className="font-medium">Meta App → WhatsApp → Configuration → Webhook</p>
            <CopyField label="Callback URL" value={base ? `${base}/api/webhooks/whatsapp` : "Set APP_BASE_URL first"} />
            <p className="text-xs text-muted-foreground">Verify token: the value of WHATSAPP_VERIFY_TOKEN. Subscribe to the <code>messages</code> field. Every request is checked against WHATSAPP_APP_SECRET (X-Hub-Signature-256).</p>
            {waSettings.display_phone_number ? <p className="text-xs">Verified number: <span className="font-medium">{waSettings.display_phone_number}</span> {waSettings.verified_name ? `· ${waSettings.verified_name}` : ""}</p> : null}
            <p className="text-xs text-muted-foreground">Free-form replies are allowed only within 24 hours of the customer&apos;s last message; after that, the conversation page offers approved templates.</p>
          </div>
        </Card>

        <Card
          id="telegram"
          title="Telegram Bot API"
          icon={<Send />}
          state={s.telegram}
          toggle
          vars={[
            { name: "TELEGRAM_BOT_TOKEN", value: env.telegramToken(), secret: true },
            { name: "TELEGRAM_WEBHOOK_SECRET", value: env.telegramWebhookSecret(), secret: true },
            { name: "TELEGRAM_ADMIN_CHAT_ID", value: env.telegramAdminChatId(), optional: true },
          ]}
        >
          <div className="grid gap-2 text-[13px]">
            <CopyField label="Webhook URL" value={base ? `${base}/api/webhooks/telegram` : "Set APP_BASE_URL first"} />
            {tgSettings.bot_username ? <p className="text-xs">Bot: <span className="font-medium">@{tgSettings.bot_username}</span>{tgSettings.webhook_url ? ` · registered at ${tgSettings.webhook_url}` : ""}</p> : null}
            <p className="text-xs text-muted-foreground">Registering sends the webhook secret to Telegram, which returns it in every update. Only private chats are answered; groups are ignored.</p>
            <TelegramWebhookButton disabled={s.telegram.missing.length > 0 || !base} />
          </div>
        </Card>

        <Card
          id="website"
          title="Website live chat"
          icon={<Globe />}
          state={s.website}
          toggle
          vars={[
            { name: "CHAT_ALLOWED_ORIGINS", value: env.chatAllowedOrigins().join(", ") },
            { name: "AUTH_SECRET", value: env.authSecret(), secret: true },
          ]}
        >
          <div className="grid gap-2 text-[13px]">
            <p className="font-medium">Add to www.finutex.com</p>
            <CopyField label="Embed script" value={`<script src="${base || "https://<this-deployment>"}/widget.js" defer></script>`} />
            <p className="text-xs text-muted-foreground">
              The site&apos;s Content-Security-Policy must also allow this origin. The ready-made patch for the website repository is in
              <code> integrations/finutex-website/</code> of this project. The widget stays hidden until this channel is switched on.
            </p>
            <Link href="/chat" target="_blank" className="text-xs font-medium text-accent-ink hover:underline">Open the hosted chat page (/chat) ↗</Link>
          </div>
        </Card>

        <Card
          id="ai"
          title="AI provider · OpenAI"
          icon={<Bot />}
          state={s.ai}
          toggle
          vars={[
            { name: "OPENAI_API_KEY", value: env.openaiKey(), secret: true },
            { name: "OPENAI_MODEL", value: env.openaiModel() },
            { name: "OPENAI_EMBEDDING_MODEL", value: env.openaiEmbeddingModel() },
            { name: "OPENAI_BASE_URL", value: process.env.OPENAI_BASE_URL?.trim() ?? "", optional: true },
          ]}
        >
          <p className="text-xs text-muted-foreground">Switching the AI off stops automatic replies on every platform. Incoming messages are still stored so the team can reply manually.</p>
        </Card>

        <Card
          id="database"
          title="Database · PostgreSQL / Supabase"
          icon={<Database />}
          state={s.database}
          vars={[
            { name: env.databaseUrlKey() ?? "DATABASE_URL", value: env.databaseRawUrl(), secret: true },
            { name: "SSL", value: env.databaseSsl() ? "required" : "disabled" },
          ]}
        >
          <p className="text-xs text-muted-foreground">All conversations, knowledge and settings are stored here. Row Level Security is enabled on every table so Supabase&apos;s public API keys cannot read them.</p>
        </Card>
      </div>
    </>
  );
}
