"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, requestMeta } from "@/lib/auth/session";
import { audit } from "@/lib/repo/audit";
import { logEvent, markIntegration } from "@/lib/repo/events";
import { getConversation, markConversationRead, recordOutbound, setConversationState, setConversationTags } from "@/lib/repo/conversations";
import { summarizeConversation } from "@/lib/ai/summary";
import { resolveEscalationsForConversation, setEscalationStatus } from "@/lib/repo/escalations";
import {
  createKnowledge,
  deleteKnowledge,
  embeddingText,
  getKnowledge,
  knowledgeNeedingEmbedding,
  setKnowledgeEmbedding,
  updateKnowledge,
  type KnowledgeInput,
} from "@/lib/repo/knowledge";
import { getAiConfig, setIntegrationEnabled, updateAiConfig, updateIntegrationSettings } from "@/lib/repo/config";
import { deliverText } from "@/lib/channels/deliver";
import { sendWhatsAppTemplate, whatsappPhoneInfo } from "@/lib/channels/whatsapp";
import { telegramGetMe, telegramSetWebhook, telegramWebhookInfo } from "@/lib/channels/telegram";
import { embedTexts, pingOpenAi } from "@/lib/ai/openai";
import { generateReply, type GenerateResult } from "@/lib/ai/engine";
import { env, missingConfig } from "@/lib/env";
import { sql } from "@/lib/db";
import { KNOWLEDGE_CATEGORIES, KNOWLEDGE_KINDS } from "@/lib/types";

export type ActionState = { ok: boolean; message: string | null; error: string | null };
const uuid = z.string().uuid();

function fail(error: string): ActionState {
  return { ok: false, message: null, error };
}
function done(message: string): ActionState {
  return { ok: true, message, error: null };
}

// ── Conversations ──────────────────────────────────────────────────────────

const replySchema = z.object({ conversationId: uuid, text: z.string().trim().min(1, "Write a message first.").max(4000) });

export async function replyAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = replySchema.safeParse({ conversationId: formData.get("conversationId"), text: formData.get("text") });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid message.");
  const conversation = await getConversation(parsed.data.conversationId);
  if (!conversation) return fail("Conversation not found.");

  const result = await deliverText(conversation, parsed.data.text, { sender: "admin", adminId: admin.adminId });
  await audit(admin.adminId, "manual_reply", { type: "conversation", id: conversation.id }, { delivered: result.ok, error: result.error ?? null }, (await requestMeta()).ip);
  await markConversationRead(conversation.id);
  revalidatePath(`/agent-admin/conversations/${conversation.id}`);
  return result.ok ? { ...done("Sent."), ok: true } : fail(`Not delivered: ${result.error}`);
}

const templateSchema = z.object({
  conversationId: uuid,
  template: z.string().trim().regex(/^[a-z0-9_]{1,512}$/, "Template names use lowercase letters, numbers and underscores."),
  language: z.string().trim().regex(/^[a-z]{2,3}(_[A-Z]{2})?$/, "Use a language code such as en_US or fa."),
});

export async function sendTemplateAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = templateSchema.safeParse({ conversationId: formData.get("conversationId"), template: formData.get("template"), language: formData.get("language") });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid template.");
  const conversation = await getConversation(parsed.data.conversationId);
  if (!conversation || conversation.platform !== "whatsapp") return fail("Templates are only for WhatsApp conversations.");
  if (missingConfig("whatsapp").length) return fail("WhatsApp credentials are not configured.");

  const result = await sendWhatsAppTemplate(conversation.external_chat_id, parsed.data.template, parsed.data.language);
  await recordOutbound(conversation.id, {
    sender: "admin",
    content: `[Template: ${parsed.data.template} · ${parsed.data.language}]`,
    contentType: "template",
    status: result.ok ? "sent" : "failed",
    externalId: result.ok ? result.externalId : null,
    error: result.ok ? null : result.error,
    adminId: admin.adminId,
  });
  await audit(admin.adminId, "template_sent", { type: "conversation", id: conversation.id }, { template: parsed.data.template, delivered: result.ok });
  revalidatePath(`/agent-admin/conversations/${conversation.id}`);
  return result.ok ? done("Template sent.") : fail(`Not delivered: ${result.error}`);
}

const OPS = ["takeover", "release", "pause", "resume", "resolve", "reopen"] as const;

export async function conversationAction(formData: FormData) {
  const admin = await requireAdmin();
  const parsed = z.object({ id: uuid, op: z.enum(OPS) }).safeParse({ id: formData.get("id"), op: formData.get("op") });
  if (!parsed.success) return;
  const { id, op } = parsed.data;
  switch (op) {
    case "takeover":
      await setConversationState(id, { human_takeover: true, takeover_by: admin.adminId });
      break;
    case "release":
      await setConversationState(id, { human_takeover: false, takeover_by: null });
      break;
    case "pause":
      await setConversationState(id, { ai_paused: true });
      break;
    case "resume":
      await setConversationState(id, { ai_paused: false });
      break;
    case "resolve":
      await setConversationState(id, { status: "resolved", human_takeover: false, takeover_by: null });
      await resolveEscalationsForConversation(id, admin.adminId);
      break;
    case "reopen":
      await setConversationState(id, { status: "open" });
      break;
  }
  await audit(admin.adminId, `conversation_${op}`, { type: "conversation", id });
  revalidatePath(`/agent-admin/conversations/${id}`);
  revalidatePath("/agent-admin/conversations");
  revalidatePath("/agent-admin", "layout");
}

export async function escalationAction(formData: FormData) {
  const admin = await requireAdmin();
  const parsed = z.object({ id: uuid, status: z.enum(["acknowledged", "resolved"]) }).safeParse({ id: formData.get("id"), status: formData.get("status") });
  if (!parsed.success) return;
  await setEscalationStatus(parsed.data.id, parsed.data.status, admin.adminId);
  await audit(admin.adminId, `escalation_${parsed.data.status}`, { type: "escalation", id: parsed.data.id });
  revalidatePath("/agent-admin", "layout");
}

// ── Knowledge base ─────────────────────────────────────────────────────────

const knowledgeSchema = z.object({
  id: uuid.optional(),
  category: z.enum(KNOWLEDGE_CATEGORIES.map((c) => c.id) as [string, ...string[]]),
  kind: z.enum(KNOWLEDGE_KINDS.map((c) => c.id) as [string, ...string[]]),
  title: z.string().trim().min(2, "Add a title.").max(200),
  content: z.string().trim().min(2, "Add the knowledge content.").max(20_000),
  keywords: z.string().max(1000).default(""),
  language: z.enum(["any", "en", "fa", "ps"]),
  source_url: z.union([z.literal(""), z.string().trim().url("Enter a full URL, including https://").max(500)]),
  priority: z.coerce.number().int().min(0).max(10),
});

async function tryEmbed(id: string) {
  if (!env.openaiKey()) return "not_configured" as const;
  const entry = await getKnowledge(id);
  if (!entry) return "missing" as const;
  try {
    const { model, vectors } = await embedTexts([embeddingText(entry)]);
    await setKnowledgeEmbedding(id, vectors[0], model);
    return "ok" as const;
  } catch (error) {
    await logEvent("warn", "knowledge", "embedding_failed", error instanceof Error ? error.message : "unknown", { details: { id } });
    return "failed" as const;
  }
}

export async function saveKnowledgeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = knowledgeSchema.safeParse({
    id: formData.get("id") || undefined,
    category: formData.get("category"),
    kind: formData.get("kind"),
    title: formData.get("title"),
    content: formData.get("content"),
    keywords: formData.get("keywords") ?? "",
    language: formData.get("language"),
    source_url: formData.get("source_url") ?? "",
    priority: formData.get("priority") ?? 0,
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");

  const input: KnowledgeInput = {
    category: parsed.data.category as KnowledgeInput["category"],
    kind: parsed.data.kind as KnowledgeInput["kind"],
    title: parsed.data.title,
    content: parsed.data.content,
    keywords: [...new Set(parsed.data.keywords.split(/[,،\n]/).map((k) => k.trim()).filter(Boolean))].slice(0, 40),
    language: parsed.data.language,
    source_url: parsed.data.source_url || null,
    is_active: formData.get("is_active") === "on",
    pinned: formData.get("pinned") === "on",
    priority: parsed.data.priority,
  };

  let id = parsed.data.id;
  if (id) {
    await updateKnowledge(id, input, admin.adminId);
    await audit(admin.adminId, "knowledge_updated", { type: "knowledge", id }, { title: input.title });
  } else {
    id = await createKnowledge(input, admin.adminId);
    await audit(admin.adminId, "knowledge_created", { type: "knowledge", id }, { title: input.title });
  }
  const embedded = input.is_active ? await tryEmbed(id) : "not_configured";
  revalidatePath("/agent-admin/knowledge");
  const note = embedded === "ok" ? "" : embedded === "failed" ? " Semantic index failed — it will be retried with “Re-index”." : "";
  if (!parsed.data.id) redirect(`/agent-admin/knowledge/${id}?saved=1`);
  return done(`Saved.${note}`);
}

export async function deleteKnowledgeAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = uuid.safeParse(formData.get("id"));
  if (!id.success) return;
  const entry = await getKnowledge(id.data);
  await deleteKnowledge(id.data);
  await audit(admin.adminId, "knowledge_deleted", { type: "knowledge", id: id.data }, { title: entry?.title ?? null });
  revalidatePath("/agent-admin/knowledge");
  redirect("/agent-admin/knowledge?deleted=1");
}

export async function toggleKnowledgeAction(formData: FormData) {
  const admin = await requireAdmin();
  const parsed = z.object({ id: uuid, field: z.enum(["is_active", "pinned"]), value: z.enum(["true", "false"]) }).safeParse({
    id: formData.get("id"),
    field: formData.get("field"),
    value: formData.get("value"),
  });
  if (!parsed.success) return;
  const value = parsed.data.value === "true";
  if (parsed.data.field === "is_active") await sql`update knowledge_entries set is_active = ${value}, updated_at = now(), updated_by = ${admin.adminId} where id = ${parsed.data.id}`;
  else await sql`update knowledge_entries set pinned = ${value}, updated_at = now(), updated_by = ${admin.adminId} where id = ${parsed.data.id}`;
  await audit(admin.adminId, "knowledge_toggled", { type: "knowledge", id: parsed.data.id }, { [parsed.data.field]: value });
  revalidatePath("/agent-admin/knowledge");
}

export async function reindexKnowledgeAction(_prev: ActionState): Promise<ActionState> {
  const admin = await requireAdmin();
  void _prev;
  if (!env.openaiKey()) return fail("Set OPENAI_API_KEY to build the semantic index. Keyword search works without it.");
  let count = 0;
  try {
    for (let round = 0; round < 10; round += 1) {
      const pending = await knowledgeNeedingEmbedding(32);
      if (!pending.length) break;
      const { model, vectors } = await embedTexts(pending.map(embeddingText));
      for (let i = 0; i < pending.length; i += 1) await setKnowledgeEmbedding(pending[i].id, vectors[i], model);
      count += pending.length;
    }
    await markIntegration("ai", true);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    await markIntegration("ai", false, message);
    return fail(`Indexing stopped after ${count} entries: ${message}`);
  }
  await audit(admin.adminId, "knowledge_reindexed", {}, { count });
  revalidatePath("/agent-admin/knowledge");
  return done(count ? `Indexed ${count} entr${count === 1 ? "y" : "ies"}.` : "Everything is already indexed.");
}

// ── AI instructions ────────────────────────────────────────────────────────

const configSchema = z.object({
  master_instruction: z.string().trim().min(10, "The master instruction cannot be empty.").max(8000),
  personality: z.string().trim().max(2000),
  tone: z.string().trim().max(2000),
  languages: z.string().trim().min(2).max(300),
  response_length: z.string().trim().max(1000),
  business_rules: z.string().trim().max(8000),
  restricted_topics: z.string().trim().max(4000),
  escalation_rules: z.string().trim().max(4000),
  custom_instructions: z.string().trim().max(8000),
  greeting_message: z.string().trim().max(1000),
  max_history: z.coerce.number().int().min(2).max(50),
});

export async function saveConfigAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = configSchema.safeParse(Object.fromEntries(Object.keys(configSchema.shape).map((key) => [key, formData.get(key) ?? ""])));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const before = await getAiConfig();
  const values = {
    ...parsed.data,
    languages: parsed.data.languages.split(",").map((l) => l.trim()).filter(Boolean).slice(0, 10),
    pause_on_escalation: formData.get("pause_on_escalation") === "on",
  };
  await updateAiConfig(values, admin.adminId);
  const changed = Object.keys(values).filter((key) => JSON.stringify((before as Record<string, unknown>)[key]) !== JSON.stringify((values as Record<string, unknown>)[key]));
  await audit(admin.adminId, "ai_config_updated", { type: "ai_config", id: "1" }, { changed });
  revalidatePath("/agent-admin/instructions");
  return done("AI instructions saved. New messages use them immediately.");
}

// ── Integrations ───────────────────────────────────────────────────────────

export async function toggleIntegrationAction(formData: FormData) {
  const admin = await requireAdmin();
  const parsed = z.object({ integration: z.enum(["telegram", "whatsapp", "website", "ai"]), enabled: z.enum(["true", "false"]) }).safeParse({
    integration: formData.get("integration"),
    enabled: formData.get("enabled"),
  });
  if (!parsed.success) return;
  const enabled = parsed.data.enabled === "true";
  await setIntegrationEnabled(parsed.data.integration, enabled, admin.adminId);
  await audit(admin.adminId, enabled ? "integration_enabled" : "integration_disabled", { type: "integration", id: parsed.data.integration });
  revalidatePath("/agent-admin", "layout");
}

export async function testIntegrationAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const integration = z.enum(["telegram", "whatsapp", "website", "ai", "database"]).safeParse(formData.get("integration"));
  if (!integration.success) return fail("Unknown integration.");
  const id = integration.data;
  const missing = missingConfig(id);
  if (missing.length) return fail(`Missing: ${missing.join(", ")}`);

  let result: ActionState;
  try {
    if (id === "website") {
      const origins = env.chatAllowedOrigins();
      result = done(`Live chat API ready · allowed websites: ${origins.join(", ")}`);
    } else if (id === "database") {
      const [row] = await sql<{ version: string }[]>`select current_setting('server_version') as version`;
      result = done(`Connected · PostgreSQL ${row.version}`);
    } else if (id === "ai") {
      const ping = await pingOpenAi();
      result = done(`OpenAI reachable · model ${ping.model} is available`);
    } else if (id === "telegram") {
      const me = await telegramGetMe();
      if (!me.ok) throw new Error(me.description ?? "getMe failed");
      const info = await telegramWebhookInfo();
      const url = info.result?.url || "not registered";
      const lastError = info.result?.last_error_message ? ` · last Telegram error: ${info.result.last_error_message}` : "";
      await updateIntegrationSettings("telegram", { bot_username: me.result?.username ?? null, webhook_url: info.result?.url ?? null });
      result = done(`Bot @${me.result?.username} reachable · webhook: ${url} · pending updates: ${info.result?.pending_update_count ?? 0}${lastError}`);
    } else {
      const info = await whatsappPhoneInfo();
      if (!info.ok) throw new Error(info.error);
      await updateIntegrationSettings("whatsapp", { display_phone_number: info.data.display_phone_number ?? null, verified_name: info.data.verified_name ?? null });
      result = done(`WhatsApp number ${info.data.display_phone_number ?? "?"} (${info.data.verified_name ?? "unverified name"}) · quality ${info.data.quality_rating ?? "unknown"}`);
    }
    await markIntegration(id, true);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Connection failed";
    await markIntegration(id, false, message);
    result = fail(message);
  }
  await audit(admin.adminId, "integration_tested", { type: "integration", id }, { ok: result.ok });
  revalidatePath("/agent-admin/integrations");
  return result;
}

export async function registerTelegramWebhookAction(_prev: ActionState): Promise<ActionState> {
  const admin = await requireAdmin();
  void _prev;
  const missing = missingConfig("telegram");
  if (missing.length) return fail(`Missing: ${missing.join(", ")}`);
  const base = env.appBaseUrl();
  if (!/^https:\/\//.test(base)) return fail("Set APP_BASE_URL to this deployment's public https:// address first.");
  const url = `${base}/api/webhooks/telegram`;
  const res = await telegramSetWebhook(url);
  await audit(admin.adminId, "telegram_webhook_registered", { type: "integration", id: "telegram" }, { url, ok: res.ok });
  if (!res.ok) {
    await markIntegration("telegram", false, res.description);
    return fail(res.description ?? "setWebhook failed");
  }
  await updateIntegrationSettings("telegram", { webhook_url: url });
  await markIntegration("telegram", true);
  revalidatePath("/agent-admin/integrations");
  return done(`Webhook registered: ${url}`);
}

// ── Test console ───────────────────────────────────────────────────────────

export type TestState = { error: string | null; result: (GenerateResult & { input: string }) | null };

export async function runTestAction(_prev: TestState, formData: FormData): Promise<TestState> {
  const admin = await requireAdmin();
  const parsed = z.object({ message: z.string().trim().min(1, "Write a test message.").max(2000), context: z.string().max(4000).default("") }).safeParse({
    message: formData.get("message"),
    context: formData.get("context") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input.", result: null };
  if (!env.openaiKey()) return { error: "OPENAI_API_KEY is not configured, so the AI cannot generate a reply yet. Knowledge retrieval can still be checked on the Knowledge page.", result: null };

  const history = parsed.data.context
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => (line.toLowerCase().startsWith("ai:") ? { sender: "ai" as const, content: line.slice(3).trim() } : { sender: "customer" as const, content: line.replace(/^customer:\s*/i, "") }));
  history.push({ sender: "customer", content: parsed.data.message });

  const result = await generateReply({ history, platform: "test" });
  await audit(admin.adminId, "test_console_run", {}, { blocked: result.blocked, needs_human: result.needsHuman });
  return { error: result.error, result: { ...result, input: parsed.data.message } };
}


// ── Conversation summary & tags ────────────────────────────────────────────

export async function summarizeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = uuid.safeParse(formData.get("conversationId"));
  if (!id.success) return fail("Invalid conversation.");
  if (!env.openaiKey()) return fail("Set OPENAI_API_KEY to generate summaries.");
  const result = await summarizeConversation(id.data);
  await audit(admin.adminId, "conversation_summarized", { type: "conversation", id: id.data }, { ok: result.ok });
  revalidatePath(`/agent-admin/conversations/${id.data}`);
  return result.ok ? done("Summary updated.") : fail(result.error);
}

export async function saveTagsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = uuid.safeParse(formData.get("conversationId"));
  if (!id.success) return fail("Invalid conversation.");
  const tags = [...new Set(String(formData.get("tags") ?? "").split(/[,،\n]/).map((t) => t.trim().toLowerCase().replace(/[^\p{L}\p{N}-]+/gu, "-").replace(/^-+|-+$/g, "")).filter(Boolean))].slice(0, 12);
  if (tags.some((t) => t.length > 40)) return fail("Tags must be 40 characters or fewer.");
  await setConversationTags(id.data, tags);
  await audit(admin.adminId, "conversation_tagged", { type: "conversation", id: id.data }, { tags });
  revalidatePath(`/agent-admin/conversations/${id.data}`);
  revalidatePath("/agent-admin/conversations");
  return done(tags.length ? "Tags saved." : "Tags cleared.");
}
