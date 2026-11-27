import "server-only";
import { chatJson, AiProviderError } from "@/lib/ai/openai";
import { retrieveKnowledge, type RetrievedEntry } from "@/lib/ai/retrieval";
import { buildChatMessages, buildSystemPrompt, CORE_RULES, parseModelReply, REPLY_SCHEMA, type HistoryItem } from "@/lib/ai/prompt";
import { validateReply, type ValidationIssue } from "@/lib/ai/validate";
import { detectInjection, redactSensitive, sanitizeCustomerText } from "@/lib/ai/injection";
import { summarizeConversation } from "@/lib/ai/summary";
import { detectLanguage, localized, SYSTEM_TEXT } from "@/lib/ai/language";
import { getAiConfig, getIntegrations } from "@/lib/repo/config";
import { getConversation, historyForAi, latestInboundId, setConversationState } from "@/lib/repo/conversations";
import { createEscalation, openEscalationFor, setExternalNotified } from "@/lib/repo/escalations";
import { logEvent, markIntegration } from "@/lib/repo/events";
import { rateLimit } from "@/lib/security/rate-limit";
import { deliverText } from "@/lib/channels/deliver";
import { sendTelegramText, sendTelegramTyping } from "@/lib/channels/telegram";
import { markWhatsAppRead } from "@/lib/channels/whatsapp";
import { env } from "@/lib/env";
import type { AiConfig, Conversation, LanguageCode } from "@/lib/types";
import { reasonLabel } from "@/lib/types";

export type GenerateResult = {
  reply: string;
  language: LanguageCode;
  intent: string;
  needsHuman: boolean;
  escalationReason: string | null;
  confidence: number;
  knowledge: RetrievedEntry[];
  usedKnowledgeIds: string[];
  semanticRetrieval: boolean;
  attempts: number;
  issues: ValidationIssue[][];
  blocked: boolean;
  injection: { flagged: boolean; patterns: string[] };
  model: string | null;
  latencyMs: number;
  usage: { prompt: number; completion: number; total: number };
  error: string | null;
};

const LOW_CONFIDENCE = 0.2;

function protectedTexts(config: AiConfig) {
  return [
    { text: CORE_RULES, shingle: 9 },
    { text: config.master_instruction, shingle: 16 },
    { text: config.business_rules, shingle: 16 },
    { text: config.restricted_topics, shingle: 16 },
    { text: config.escalation_rules, shingle: 16 },
    { text: config.custom_instructions, shingle: 16 },
  ];
}

/**
 * Steps 4–8 of the pipeline: context → knowledge → rules → model → validation.
 * Has no side effects on the conversation, so the admin test console can use it directly.
 */
export async function generateReply(input: {
  history: HistoryItem[];
  platform: "telegram" | "whatsapp" | "website" | "test";
  customerName?: string | null;
  config?: AiConfig;
  conversationLanguage?: string | null;
}): Promise<GenerateResult> {
  const config = input.config ?? (await getAiConfig());
  // Customer text is sanitised (prompt-block delimiters, control characters) and card numbers
  // are masked before anything is sent to the AI provider.
  const history = input.history.map((item) => (item.sender === "customer" ? { ...item, content: redactSensitive(sanitizeCustomerText(item.content)) } : item));
  const customerTurns = history.filter((item) => item.sender === "customer");
  const latest = customerTurns.at(-1)?.content ?? "";
  const hint = detectLanguage(latest);
  const languageHint = hint.code === "other" ? (input.conversationLanguage ?? "en") : hint.code;
  const injection = detectInjection(latest);

  // Retrieval uses the latest customer message plus the one before it, so short follow-ups
  // ("how much is it?") still find the topic of the conversation.
  const retrievalText = customerTurns.slice(-2).map((item) => item.content).join("\n");
  const retrieval = await retrieveKnowledge(retrievalText);
  const knowledgeText = retrieval.entries.map((entry) => `${entry.title}\n${entry.content}\n${entry.source_url ?? ""}`).join("\n");

  const usage = { prompt: 0, completion: 0, total: 0 };
  const base: Omit<GenerateResult, "reply" | "language" | "intent" | "needsHuman" | "escalationReason" | "confidence" | "usedKnowledgeIds" | "attempts" | "issues" | "blocked" | "model" | "latencyMs" | "error" | "usage"> = {
    knowledge: retrieval.entries,
    semanticRetrieval: retrieval.semantic,
    injection,
  };

  const issues: ValidationIssue[][] = [];
  let correction: string[] | undefined;
  let lastModel: string | null = null;
  let latencyMs = 0;

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const system = buildSystemPrompt(config, retrieval.entries, {
      platform: input.platform,
      languageHint,
      customerFirstName: input.customerName?.split(" ")[0] ?? null,
      injectionFlagged: injection.flagged,
      correction,
    });
    let parsed;
    try {
      const completion = await chatJson(buildChatMessages(system, history), REPLY_SCHEMA);
      lastModel = completion.model;
      latencyMs += completion.latencyMs;
      usage.prompt += completion.usage.prompt ?? 0;
      usage.completion += completion.usage.completion ?? 0;
      usage.total = usage.prompt + usage.completion;
      parsed = parseModelReply(completion.content);
    } catch (error) {
      const message = error instanceof AiProviderError || error instanceof Error ? error.message : "AI request failed";
      return {
        ...base,
        reply: localized(SYSTEM_TEXT.technicalProblem, languageHint),
        language: languageHint as LanguageCode,
        intent: "other",
        needsHuman: true,
        escalationReason: "ai_error",
        confidence: 0,
        usedKnowledgeIds: [],
        attempts: attempt,
        issues,
        blocked: true,
        model: lastModel,
        latencyMs,
        usage,
        error: message,
      };
    }

    const check = validateReply(parsed.reply, { knowledgeText, protectedTexts: protectedTexts(config), escalationRecorded: false });
    if (check.ok) {
      const language = parsed.language === "other" ? (languageHint as LanguageCode) : parsed.language;
      let needsHuman = parsed.needs_human;
      let reason = parsed.escalation_reason !== "none" ? parsed.escalation_reason : null;
      if (!needsHuman && parsed.confidence < LOW_CONFIDENCE && parsed.intent !== "general_question") {
        needsHuman = true;
        reason = "low_confidence";
      }
      if (needsHuman && !reason) reason = "low_confidence";
      const known = new Set(retrieval.entries.map((entry) => entry.id));
      return {
        ...base,
        reply: parsed.reply,
        language,
        intent: parsed.intent,
        needsHuman,
        escalationReason: needsHuman ? reason : null,
        confidence: parsed.confidence,
        usedKnowledgeIds: parsed.knowledge_ids_used.filter((id) => known.has(id)),
        attempts: attempt,
        issues,
        blocked: false,
        model: lastModel,
        latencyMs,
        usage,
        error: null,
      };
    }
    issues.push(check.issues);
    correction = check.issues.map((issue) => issue.detail);
  }

  return {
    ...base,
    reply: localized(SYSTEM_TEXT.noInfo, languageHint),
    language: languageHint as LanguageCode,
    intent: "other",
    needsHuman: true,
    escalationReason: "validation_blocked",
    confidence: 0,
    usedKnowledgeIds: [],
    attempts: 2,
    issues,
    blocked: true,
    model: lastModel,
    latencyMs,
    usage,
    error: null,
  };
}

async function notifyAdminOnTelegram(escalationId: string, conversation: Conversation, reason: string) {
  const chatId = env.telegramAdminChatId();
  if (!chatId) return;
  const link = env.appBaseUrl() ? `${env.appBaseUrl()}/agent-admin/conversations/${conversation.id}` : "(set APP_BASE_URL for a direct link)";
  const result = await sendTelegramText(
    chatId,
    `FINUTEX Agent — human assistance needed\nReason: ${reasonLabel(reason)}\nPlatform: ${conversation.platform}\nConversation: ${link}`,
  );
  await setExternalNotified(escalationId, result.ok, result.ok ? undefined : result.error);
}

/**
 * Creates the escalation record. The customer is only told the team was notified when the
 * record was actually stored (the dashboard is the notification channel).
 */
export async function escalateConversation(conversation: Conversation, messageId: string | null, reason: string, details: string, config: AiConfig) {
  try {
    const existing = await openEscalationFor(conversation.id);
    if (existing) return { recorded: true, alreadyOpen: true as const };
    const id = await createEscalation({ conversationId: conversation.id, messageId, reason, details });
    if (!id) throw new Error("Escalation insert returned no id");
    await setConversationState(conversation.id, { status: "needs_human", ...(config.pause_on_escalation ? { ai_paused: true } : {}) });
    await logEvent("warn", "ai", "escalated", reasonLabel(reason), { conversationId: conversation.id, details: { escalationId: id, reason } });
    notifyAdminOnTelegram(id, conversation, reason).catch(() => {});
    return { recorded: true, alreadyOpen: false as const };
  } catch (error) {
    await logEvent("error", "ai", "escalation_failed", error instanceof Error ? error.message : "unknown", { conversationId: conversation.id });
    return { recorded: false, alreadyOpen: false as const };
  }
}

export type InboundContext = {
  conversationId: string;
  messageId: string;
  externalMessageId: string;
  kind: "text" | "command" | "unsupported";
  text: string;
  /** Language the platform reports for the user (Telegram language_code), if any. */
  languageHint?: string | null;
};

/**
 * Steps 9–11 for a stored inbound message: decide whether to answer, generate, escalate,
 * send on the original platform, store and log. Runs after the webhook has already returned 200.
 */
export async function processInbound(ctx: InboundContext) {
  const conversation = await getConversation(ctx.conversationId);
  if (!conversation) return;
  const integrations = await getIntegrations();

  if (conversation.platform === "whatsapp") markWhatsAppRead(ctx.externalMessageId).catch(() => {});

  if (!integrations.ai?.enabled || !integrations[conversation.platform]?.enabled) {
    await logEvent("info", conversation.platform, "auto_reply_disabled", "AI or platform responses are switched off", { conversationId: conversation.id });
    return;
  }
  if (conversation.ai_paused || conversation.human_takeover) {
    await logEvent("info", "ai", "ai_paused_skip", "AI paused for this conversation", { conversationId: conversation.id });
    return;
  }

  // Burst protection: if a newer message from the same customer is already stored, let that
  // run answer both instead of sending two replies.
  if ((await latestInboundId(conversation.id)) !== ctx.messageId) {
    await logEvent("info", "ai", "superseded", "A newer customer message will be answered instead", { conversationId: conversation.id });
    return;
  }

  const limit = await rateLimit(`conv:${conversation.id}`, 12, 300);
  if (!limit.allowed) {
    await logEvent("warn", conversation.platform, "rate_limited", `Customer exceeded ${limit.limit} messages / 5 min`, { conversationId: conversation.id });
    if (limit.count === limit.limit + 1) {
      await deliverText(conversation, localized(SYSTEM_TEXT.rateLimited, conversation.language), { sender: "system", contentType: "notice" });
    }
    return;
  }

  const config = await getAiConfig();

  if (ctx.kind === "unsupported") {
    // Log only the message type, never the customer's caption text.
    await logEvent("info", conversation.platform, "unsupported_message", ctx.text.match(/^\[[a-z_]+\]/i)?.[0] ?? "[unsupported]", { conversationId: conversation.id });
    await deliverText(conversation, localized(SYSTEM_TEXT.unsupported, conversation.language), { sender: "system", contentType: "notice" });
    return;
  }

  if (ctx.kind === "command" && /^\/start\b/i.test(ctx.text) && config.greeting_message.trim()) {
    await deliverText(conversation, config.greeting_message.trim(), { sender: "ai", metadata: { greeting: true } });
    return;
  }
  if (ctx.kind === "command" && /^\/help\b/i.test(ctx.text)) {
    const lang = conversation.language ?? (ctx.languageHint?.slice(0, 2) || null);
    await deliverText(conversation, localized(SYSTEM_TEXT.help, lang), { sender: "system", contentType: "notice", metadata: { help: true } });
    return;
  }

  if (conversation.platform === "telegram") sendTelegramTyping(conversation.external_chat_id).catch(() => {});

  const history = (await historyForAi(conversation.id, config.max_history)).map((m) => ({ sender: m.sender, content: m.content }));
  const result = await generateReply({
    history,
    platform: conversation.platform,
    customerName: conversation.customer_name,
    config,
    conversationLanguage: conversation.language,
  });

  await markIntegration("ai", !result.error, result.error ?? undefined);
  if (result.error) await logEvent("error", "ai", "ai_error", result.error, { conversationId: conversation.id });
  if (result.injection.flagged) {
    await logEvent("warn", "ai", "prompt_injection_detected", result.injection.patterns.join(", "), { conversationId: conversation.id });
  }
  if (result.issues.length) {
    await logEvent(result.blocked ? "warn" : "info", "ai", result.blocked ? "reply_blocked" : "reply_corrected", result.issues.flat().map((i) => i.code).join(", "), {
      conversationId: conversation.id,
      details: { issues: result.issues },
    });
  }

  await setConversationState(conversation.id, {
    language: result.language === "other" ? undefined : result.language,
    intent: result.intent === "other" ? undefined : result.intent,
  });

  let reply = result.reply;
  let escalation: { recorded: boolean; alreadyOpen: boolean } | null = null;
  if (result.needsHuman && result.escalationReason) {
    escalation = await escalateConversation(conversation, ctx.messageId, result.escalationReason, result.error ?? result.issues.flat().map((i) => i.detail).join("; "), config);
    if (escalation.recorded && !escalation.alreadyOpen) reply = `${reply}\n\n${localized(SYSTEM_TEXT.escalated, result.language)}`;
    if (!escalation.recorded) reply = `${reply}\n\n${localized(SYSTEM_TEXT.escalationFailed, result.language)}`;
  }

  const delivery = await deliverText(conversation, reply, {
    sender: "ai",
    metadata: {
      model: result.model,
      latency_ms: result.latencyMs,
      usage: result.usage,
      intent: result.intent,
      language: result.language,
      confidence: result.confidence,
      knowledge_ids: result.usedKnowledgeIds,
      retrieved: result.knowledge.map((k) => ({ id: k.id, title: k.title, score: Number(k.score.toFixed(3)), reason: k.reason })),
      semantic_retrieval: result.semanticRetrieval,
      attempts: result.attempts,
      blocked: result.blocked,
      escalated: escalation?.recorded ?? false,
      escalation_reason: result.escalationReason,
      injection: result.injection.flagged ? result.injection.patterns : undefined,
    },
  });

  await logEvent(delivery.ok ? "info" : "error", "ai", delivery.ok ? "replied" : "reply_not_delivered", delivery.error, {
    conversationId: conversation.id,
    details: { latency_ms: result.latencyMs, attempts: result.attempts, tokens: result.usage.total },
  });

  // Staff-facing summary for the human who picks this up (best effort, never sent to the customer).
  if (escalation?.recorded && !escalation.alreadyOpen && !result.error) {
    await summarizeConversation(conversation.id).catch(() => {});
  }
}
