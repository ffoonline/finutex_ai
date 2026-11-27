import type { NextRequest } from "next/server";
import { z } from "zod";
import { chatGuard, chatJson, chatPreflight, readChatBody, visitorFrom } from "@/lib/chat/http";
import { findConversation, setConversationRating } from "@/lib/repo/conversations";
import { logEvent } from "@/lib/repo/events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().trim().max(500).optional().default("") });

/** Optional 1–5 rating of the visitor's own conversation. */
export async function POST(request: NextRequest) {
  const blocked = await chatGuard(request);
  if (blocked) return blocked;
  const visitor = visitorFrom(request);
  if (!visitor) return chatJson(request, { error: "invalid_session" }, 401);
  const parsed = schema.safeParse((await readChatBody(request)) ?? {});
  if (!parsed.success) return chatJson(request, { error: "bad_request" }, 400);
  const conversation = await findConversation("website", visitor.sessionId);
  if (!conversation) return chatJson(request, { error: "no_conversation" }, 404);
  await setConversationRating(conversation.id, parsed.data.rating, parsed.data.comment || null);
  await logEvent("info", "website", "chat_rated", `${parsed.data.rating}/5`, { conversationId: conversation.id });
  return chatJson(request, { ok: true });
}

export function OPTIONS(request: NextRequest) {
  return chatPreflight(request);
}
