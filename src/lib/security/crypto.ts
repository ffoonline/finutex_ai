import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/** Constant-time string comparison (length is not secret here, content is). */
export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) {
    // Still spend comparable time so length mismatches are not trivially faster.
    timingSafeEqual(left, Buffer.alloc(left.length));
    return false;
  }
  return timingSafeEqual(left, right);
}

export function hmacSha256Hex(secret: string, payload: string | Buffer): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/**
 * Verifies Meta's X-Hub-Signature-256 header ("sha256=<hex>") against the raw request body.
 * https://developers.facebook.com/docs/graph-api/webhooks/getting-started#validate-payloads
 */
export function verifyMetaSignature(rawBody: string, header: string | null, appSecret: string): boolean {
  if (!header || !appSecret) return false;
  const match = /^sha256=([a-f0-9]{64})$/i.exec(header.trim());
  if (!match) return false;
  const expected = hmacSha256Hex(appSecret, Buffer.from(rawBody, "utf8"));
  return safeEqual(expected, match[1].toLowerCase());
}

/** Telegram echoes the secret_token given to setWebhook in X-Telegram-Bot-Api-Secret-Token. */
export function verifyTelegramSecret(header: string | null, secret: string): boolean {
  if (!header || !secret) return false;
  return safeEqual(header, secret);
}
