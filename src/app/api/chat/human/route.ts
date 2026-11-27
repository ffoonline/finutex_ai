import { after, type NextRequest } from "next/server";
import { z } from "zod";
import { chatClientIp, chatGuard, chatJson, chatPreflight, readChatBody, visitorFrom } from "@/lib/chat/http";
import { findConversation, publicMessages, recordInbound, setConversationState, setCustomerContact, upsertConversation } from "@/lib/repo/conversations";
import { getAiConfig } from "@/lib/repo/config";
import { logEvent } from "@/lib/repo/events";
import { rateLimit } from "@/lib/security/rate-limit";
import { escalateConversation } from "@/lib/ai/engine";
import { summarizeConversation } from "@/lib/ai/summary";
import { deliverText } from "@/lib/channels/deliver";
import { localized, SYSTEM_TEXT } from "@/lib/ai/language";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const schema = z.object({
  name: z.string().trim().max(80).optional().default(""),
  email: z.union([z.literal(""), z.string().trim().email().max(200)]).optional().default(""),
  note: z.string().trim().max(1000).optional().default(""),
  lang: z.enum(["en", "fa", "ps"]).optional(),
  hp: z.string().max(0).optional(),
});

/**
 * "Talk to a person". Name and email are optional and asked for only here. The visitor is
 * told the team has the request only after the escalation record is stored.
 */
export async function POST(request: NextRequest) {
  const blocked = await chatGuard(request);
  if (blocked) return blocked;
  const visitor = visitorFrom(request);
  if (!visitor) return chatJson(request, { error: "invalid_session" }, 401);
  const parsed = schema.safeParse((await readChatBody(request)) ?? {});
  if (!parsed.success) return chatJson(request, { error: "bad_request", field: parsed.error.issues[0]?.path[0] ?? null }, 400);

  const limit = await rateLimit(`chat-human:${chatClientIp(request)}`, 5, 3600);
  if (!limit.allowed) return chatJson(request, { error: "rate_limited" }, 429);

  try {
    const conversation = await upsertConversation("website", visitor.sessionId, {});
    if (parsed.data.name || parsed.data.email) await setCustomerContact(conversation.id, { name: parsed.data.name || null, email: parsed.data.email || null });
    if (parsed.data.note) await recordInbound(conversation.id, { content: parsed.data.note, contentType: "text", externalId: randomUUID() });
    if (!conversation.language && parsed.data.lang) await setConversationState(conversation.id, { language: parsed.data.lang });

    const config = await getAiConfig();
    const fresh = (await findConversation("website", visitor.sessionId))!;
    const result = await escalateConversation(fresh, null, "customer_requested_human", "Requested from the website chat", config);
    const lang = fresh.language ?? parsed.data.lang ?? null;
    const text = !result.recorded
      ? localized(SYSTEM_TEXT.escalationFailed, lang)
      : result.alreadyOpen
        ? localized(SYSTEM_TEXT.alreadyEscalated, lang)
        : localized(SYSTEM_TEXT.escalated, lang);
    const delivered = await deliverText(fresh, text, { sender: "system", contentType: "notice", metadata: { human_request: true } });
    if (result.recorded && !result.alreadyOpen) after(() => summarizeConversation(fresh.id).then(() => undefined).catch(() => undefined));

    const latest = await findConversation("website", visitor.sessionId);
    const since = new Date(new Date(delivered.messages[0]?.created_at ?? Date.now()).getTime() - 1);
    return chatJson(request, {
      ok: result.recorded,
      messages: await publicMessages(fresh.id, since),
      state: latest ? { needsHuman: latest.status === "needs_human", humanActive: latest.human_takeover } : null,
    });
  } catch (error) {
    await logEvent("error", "website", "human_request_failed", error instanceof Error ? error.message : "unknown");
    return chatJson(request, { error: "unavailable" }, 500);
  }
}

export function OPTIONS(request: NextRequest) {
  return chatPreflight(request);
}
