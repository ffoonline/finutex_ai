import "server-only";
import { after } from "next/server";
import { recordInbound, upsertConversation } from "@/lib/repo/conversations";
import { logEvent, markIntegration } from "@/lib/repo/events";
import { processInbound } from "@/lib/ai/engine";
import type { InboundEvent } from "@/lib/channels/parse";

/**
 * Stores an inbound platform message (idempotently) and schedules the AI work to run after
 * the HTTP response, so the webhook answers Telegram/Meta within milliseconds.
 * Throws only on database failure — the caller then returns 5xx so the platform retries.
 */
export async function ingest(event: InboundEvent): Promise<"stored" | "duplicate"> {
  const conversation = await upsertConversation(event.platform, event.chatId, { name: event.customerName, handle: event.customerHandle });
  const message = await recordInbound(conversation.id, {
    content: event.text,
    contentType: event.kind === "unsupported" ? "unsupported" : "text",
    externalId: event.messageId,
    metadata: event.originalType ? { original_type: event.originalType } : {},
  });
  if (!message) return "duplicate";

  await markIntegration(event.platform, true);
  after(async () => {
    try {
      await processInbound({
        conversationId: conversation.id,
        messageId: message.id,
        externalMessageId: event.messageId,
        kind: event.kind,
        text: event.text,
        languageHint: event.languageCode ?? null,
      });
    } catch (error) {
      await logEvent("error", "ai", "processing_failed", error instanceof Error ? error.message : "unknown", { conversationId: conversation.id });
    }
  });
  return "stored";
}

export function clientIp(headers: Headers) {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
}

export const MAX_WEBHOOK_BYTES = 512 * 1024;
