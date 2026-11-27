import { NextResponse, type NextRequest } from "next/server";
import { env, missingConfig } from "@/lib/env";
import { verifyTelegramSecret } from "@/lib/security/crypto";
import { parseTelegramUpdate, type TgUpdate } from "@/lib/channels/parse";
import { clientIp, ingest, MAX_WEBHOOK_BYTES } from "@/lib/channels/ingest";
import { logEvent } from "@/lib/repo/events";
import { rateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ok = (extra: Record<string, unknown> = {}) => NextResponse.json({ ok: true, ...extra });

export async function POST(request: NextRequest) {
  if (missingConfig("telegram").length) {
    return NextResponse.json({ ok: false, error: "Telegram is not configured" }, { status: 503 });
  }

  if (!verifyTelegramSecret(request.headers.get("x-telegram-bot-api-secret-token"), env.telegramWebhookSecret())) {
    const ip = clientIp(request.headers);
    const limit = await rateLimit(`tg-badsecret:${ip}`, 20, 600).catch(() => ({ count: 1 }));
    if (limit.count <= 3) await logEvent("warn", "telegram", "invalid_webhook_secret", `Rejected request from ${ip}`);
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  if (Number(request.headers.get("content-length") ?? 0) > MAX_WEBHOOK_BYTES) {
    return NextResponse.json({ ok: false, error: "Payload too large" }, { status: 413 });
  }

  let update: TgUpdate;
  try {
    const raw = await request.text();
    if (raw.length > MAX_WEBHOOK_BYTES) return NextResponse.json({ ok: false }, { status: 413 });
    update = JSON.parse(raw) as TgUpdate;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const event = parseTelegramUpdate(update);
  if ("ignore" in event) return ok({ ignored: event.ignore });

  try {
    const result = await ingest(event);
    return ok(result === "duplicate" ? { duplicate: true } : {});
  } catch (error) {
    console.error("[telegram] ingest failed", error instanceof Error ? error.message : error);
    // 5xx → Telegram retries later; the unique message index prevents a double insert.
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

export function GET() {
  return NextResponse.json({ ok: true, endpoint: "telegram-webhook" });
}
