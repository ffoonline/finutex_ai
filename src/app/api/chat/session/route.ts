import type { NextRequest } from "next/server";
import { chatClientIp, chatGuard, chatJson, chatPreflight, readChatBody } from "@/lib/chat/http";
import { createVisitorSession, verifyVisitorToken } from "@/lib/chat/session";
import { findConversation, publicMessages } from "@/lib/repo/conversations";
import { rateLimit } from "@/lib/security/rate-limit";
import { env } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Starts or resumes a visitor session. Resuming returns that visitor's own history only.
 * A new session creates nothing in the database until the first message is sent.
 */
export async function POST(request: NextRequest) {
  const blocked = await chatGuard(request);
  if (blocked) return blocked;
  const body = await readChatBody(request);
  if (!body) return chatJson(request, { error: "bad_request" }, 400);

  const existing = verifyVisitorToken(typeof body.token === "string" ? body.token : null, env.authSecret());
  if (existing) {
    const conversation = await findConversation("website", existing.sessionId);
    return chatJson(request, {
      token: body.token,
      messages: conversation ? await publicMessages(conversation.id) : [],
      state: conversation ? { needsHuman: conversation.status === "needs_human", humanActive: conversation.human_takeover } : null,
    });
  }

  const limit = await rateLimit(`chat-session:${chatClientIp(request)}`, 20, 3600);
  if (!limit.allowed) return chatJson(request, { error: "rate_limited" }, 429);
  const session = createVisitorSession(env.authSecret());
  return chatJson(request, { token: session.token, messages: [], state: null });
}

export function OPTIONS(request: NextRequest) {
  return chatPreflight(request);
}
