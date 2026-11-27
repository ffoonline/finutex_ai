import "server-only";
import { recordOutbound } from "@/lib/repo/conversations";
import { logEvent, markIntegration } from "@/lib/repo/events";
import { splitForPlatform } from "@/lib/ai/validate";
import { sendTelegramText } from "@/lib/channels/telegram";
import { insideServiceWindow, sendWhatsAppText } from "@/lib/channels/whatsapp";
import type { Conversation, Message } from "@/lib/types";

export type DeliveryResult = { ok: boolean; messages: Message[]; error?: string };

/**
 * Sends text to the customer on the conversation's own platform and records every outbound
 * message with its real delivery status. Never reports success unless the platform accepted it.
 */
export async function deliverText(
  conversation: Pick<Conversation, "id" | "platform" | "external_chat_id" | "last_inbound_at">,
  text: string,
  options: { sender: "ai" | "admin" | "system"; adminId?: string | null; metadata?: Record<string, unknown>; contentType?: Message["content_type"] },
): Promise<DeliveryResult> {
  const stored: Message[] = [];

  // Website chat: nothing to push — the visitor's widget receives the stored message in the
  // HTTP response or on its next poll, so it is recorded as sent.
  if (conversation.platform === "website") {
    stored.push(
      await recordOutbound(conversation.id, { sender: options.sender, content: text, status: "sent", adminId: options.adminId, metadata: options.metadata, contentType: options.contentType }),
    );
    await markIntegration("website", true);
    return { ok: true, messages: stored };
  }

  const parts = splitForPlatform(text);

  if (conversation.platform === "whatsapp" && !insideServiceWindow(conversation.last_inbound_at)) {
    const error = "Outside WhatsApp's 24-hour customer service window — send an approved template instead.";
    stored.push(
      await recordOutbound(conversation.id, { sender: options.sender, content: text, status: "failed", error, adminId: options.adminId, metadata: options.metadata, contentType: options.contentType }),
    );
    return { ok: false, messages: stored, error };
  }

  let firstError: string | undefined;
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    const result =
      conversation.platform === "telegram"
        ? await sendTelegramText(conversation.external_chat_id, part)
        : await sendWhatsAppText(conversation.external_chat_id, part);
    const metadata = { ...(options.metadata ?? {}), ...(parts.length > 1 ? { part: i + 1, parts: parts.length } : {}) };
    if (result.ok) {
      stored.push(await recordOutbound(conversation.id, { sender: options.sender, content: part, status: "sent", externalId: result.externalId || null, adminId: options.adminId, metadata, contentType: options.contentType }));
    } else {
      firstError ??= result.error;
      stored.push(await recordOutbound(conversation.id, { sender: options.sender, content: part, status: "failed", error: result.error, adminId: options.adminId, metadata, contentType: options.contentType }));
      break;
    }
  }

  await markIntegration(conversation.platform, !firstError, firstError);
  if (firstError) {
    await logEvent("error", conversation.platform, "send_failed", firstError, { conversationId: conversation.id, details: { sender: options.sender } });
  }
  return { ok: !firstError, messages: stored, error: firstError };
}
