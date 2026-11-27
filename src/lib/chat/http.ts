import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { corsHeaders, isAllowedOrigin } from "@/lib/chat/cors";
import { verifyVisitorToken } from "@/lib/chat/session";
import { isEnabled } from "@/lib/repo/config";

export const MAX_CHAT_BODY_BYTES = 8 * 1024;

function selfOrigins(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  return [env.appBaseUrl(), host ? `${proto}://${host}` : ""].filter(Boolean);
}

export function chatOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  return { origin, allowed: isAllowedOrigin(origin, env.chatAllowedOrigins(), selfOrigins(request)) };
}

export function chatJson(request: NextRequest, body: unknown, status = 200) {
  const { origin, allowed } = chatOrigin(request);
  return NextResponse.json(body, { status, headers: { ...(allowed ? corsHeaders(origin) : { Vary: "Origin" }), "Cache-Control": "no-store" } });
}

export function chatPreflight(request: NextRequest) {
  const { origin, allowed } = chatOrigin(request);
  if (!allowed) return new NextResponse(null, { status: 403, headers: { Vary: "Origin" } });
  return new NextResponse(null, { status: 204, headers: corsHeaders(origin) });
}

/** Common checks for every chat endpoint: allowed origin, channel switched on, configured secret. */
export async function chatGuard(request: NextRequest): Promise<NextResponse | null> {
  const { allowed } = chatOrigin(request);
  if (!allowed) return chatJson(request, { error: "origin_not_allowed" }, 403);
  if (env.authSecret().length < 32) return chatJson(request, { error: "not_configured" }, 503);
  if (!(await isEnabled("website").catch(() => false))) return chatJson(request, { error: "offline" }, 503);
  return null;
}

export function visitorFrom(request: NextRequest) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : null;
  return verifyVisitorToken(token, env.authSecret());
}

export async function readChatBody(request: NextRequest): Promise<Record<string, unknown> | null> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_CHAT_BODY_BYTES) return null;
  const raw = await request.text();
  if (raw.length > MAX_CHAT_BODY_BYTES) return null;
  try {
    const value = JSON.parse(raw || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function chatClientIp(request: NextRequest) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}
