import { createHmac, randomUUID } from "node:crypto";
import { safeEqual } from "@/lib/security/crypto";

/**
 * Website chat visitor sessions. A visitor gets a random session id plus an HMAC signature
 * (keyed with AUTH_SECRET). No database row exists until the visitor sends a message, and a
 * token can only ever open its own conversation.
 */
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

function sign(secret: string, payload: string) {
  return createHmac("sha256", secret).update(`finutex-chat:${payload}`).digest("base64url");
}

export function createVisitorSession(secret: string, now = Date.now()) {
  const sessionId = `web_${randomUUID().replace(/-/g, "")}`;
  const issued = now.toString(36);
  return { sessionId, token: `${sessionId}.${issued}.${sign(secret, `${sessionId}.${issued}`)}` };
}

export function verifyVisitorToken(token: string | null | undefined, secret: string, now = Date.now()): { sessionId: string } | null {
  if (!token || token.length > 200 || secret.length < 32) return null;
  const match = /^(web_[a-f0-9]{32})\.([a-z0-9]{1,12})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!match) return null;
  const [, sessionId, issued, signature] = match;
  if (!safeEqual(signature, sign(secret, `${sessionId}.${issued}`))) return null;
  const issuedAt = parseInt(issued, 36);
  if (!Number.isFinite(issuedAt) || issuedAt > now + 60_000 || now - issuedAt > MAX_AGE_MS) return null;
  return { sessionId };
}
