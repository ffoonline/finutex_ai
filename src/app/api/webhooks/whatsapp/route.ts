import { NextResponse, type NextRequest } from "next/server";
import { env, missingConfig } from "@/lib/env";
import { safeEqual, verifyMetaSignature } from "@/lib/security/crypto";
import { parseWhatsAppPayload, type WaPayload } from "@/lib/channels/parse";
import { clientIp, ingest, MAX_WEBHOOK_BYTES } from "@/lib/channels/ingest";
import { updateDeliveryByExternalId } from "@/lib/repo/conversations";
import { logEvent } from "@/lib/repo/events";
import { rateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Meta webhook verification handshake (hub.challenge). */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const mode = params.get("hub.mode");
  const token = params.get("hub.verify_token") ?? "";
  const challenge = params.get("hub.challenge") ?? "";
  const expected = env.whatsappVerifyToken();
  if (mode === "subscribe" && expected && safeEqual(token, expected) && /^[\w-]{1,256}$/.test(challenge)) {
    return new NextResponse(challenge, { status: 200, headers: { "content-type": "text/plain" } });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

export async function POST(request: NextRequest) {
  if (missingConfig("whatsapp").length) {
    return NextResponse.json({ ok: false, error: "WhatsApp is not configured" }, { status: 503 });
  }
  if (Number(request.headers.get("content-length") ?? 0) > MAX_WEBHOOK_BYTES) {
    return NextResponse.json({ ok: false }, { status: 413 });
  }

  const raw = await request.text();
  if (raw.length > MAX_WEBHOOK_BYTES) return NextResponse.json({ ok: false }, { status: 413 });

  if (!verifyMetaSignature(raw, request.headers.get("x-hub-signature-256"), env.whatsappAppSecret())) {
    const ip = clientIp(request.headers);
    const limit = await rateLimit(`wa-badsig:${ip}`, 20, 600).catch(() => ({ count: 1 }));
    if (limit.count <= 3) await logEvent("warn", "whatsapp", "invalid_signature", `Rejected request from ${ip}`);
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let payload: WaPayload;
  try {
    payload = JSON.parse(raw) as WaPayload;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const { messages, statuses } = parseWhatsAppPayload(payload, env.whatsappPhoneNumberId());

  try {
    for (const status of statuses) {
      await updateDeliveryByExternalId(status.externalId, status.status, status.error);
      if (status.status === "failed") {
        await logEvent("error", "whatsapp", "delivery_failed", status.error ?? "Message failed", { details: { externalId: status.externalId } });
      }
    }
    let duplicates = 0;
    for (const message of messages) {
      if ((await ingest(message)) === "duplicate") duplicates += 1;
    }
    return NextResponse.json({ ok: true, received: messages.length, statuses: statuses.length, duplicates });
  } catch (error) {
    console.error("[whatsapp] ingest failed", error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
