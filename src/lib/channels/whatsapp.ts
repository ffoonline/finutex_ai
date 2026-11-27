import "server-only";
import { env } from "@/lib/env";

type GraphError = { error?: { message?: string; code?: number; error_subcode?: number; type?: string } };

async function graph<T>(path: string, init: { method?: string; body?: unknown } = {}) {
  const token = env.whatsappToken();
  if (!token) return { ok: false as const, error: "WHATSAPP_ACCESS_TOKEN is not configured" };
  try {
    const response = await fetch(`${env.graphApiBase()}/${env.graphApiVersion()}/${path}`, {
      method: init.method ?? (init.body ? "POST" : "GET"),
      headers: { authorization: `Bearer ${token}`, ...(init.body ? { "content-type": "application/json" } : {}) },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });
    const json = (await response.json().catch(() => ({}))) as T & GraphError;
    if (!response.ok || json.error) {
      const e = json.error;
      return { ok: false as const, error: `WhatsApp ${response.status}${e?.code ? ` (code ${e.code})` : ""}: ${e?.message ?? "request failed"}`.slice(0, 400), code: e?.code };
    }
    return { ok: true as const, data: json as T };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "request failed" };
  }
}

type SendResult = { messages?: { id: string }[] };

export async function sendWhatsAppText(to: string, body: string) {
  const res = await graph<SendResult>(`${env.whatsappPhoneNumberId()}/messages`, {
    body: { messaging_product: "whatsapp", recipient_type: "individual", to, type: "text", text: { preview_url: true, body } },
  });
  return res.ok ? { ok: true as const, externalId: res.data.messages?.[0]?.id ?? "" } : { ok: false as const, error: res.error, code: res.code };
}

/** Approved template message — required to start a conversation outside the 24-hour window. */
export async function sendWhatsAppTemplate(to: string, name: string, languageCode: string) {
  const res = await graph<SendResult>(`${env.whatsappPhoneNumberId()}/messages`, {
    body: { messaging_product: "whatsapp", to, type: "template", template: { name, language: { code: languageCode } } },
  });
  return res.ok ? { ok: true as const, externalId: res.data.messages?.[0]?.id ?? "" } : { ok: false as const, error: res.error, code: res.code };
}

export async function markWhatsAppRead(messageId: string) {
  await graph(`${env.whatsappPhoneNumberId()}/messages`, {
    body: { messaging_product: "whatsapp", status: "read", message_id: messageId },
  });
}

export async function whatsappPhoneInfo() {
  return graph<{ display_phone_number?: string; verified_name?: string; quality_rating?: string }>(
    `${env.whatsappPhoneNumberId()}?fields=display_phone_number,verified_name,quality_rating`,
  );
}

/** Free-form messages are only allowed within 24 hours of the customer's last message. */
export const WHATSAPP_SERVICE_WINDOW_MS = 24 * 60 * 60 * 1000;
export function insideServiceWindow(lastInboundAt: Date | null, now = Date.now()) {
  return Boolean(lastInboundAt && now - new Date(lastInboundAt).getTime() < WHATSAPP_SERVICE_WINDOW_MS);
}
