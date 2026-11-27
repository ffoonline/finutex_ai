import "server-only";
import { env } from "@/lib/env";

type TgResult<T> = { ok: boolean; result?: T; description?: string; error_code?: number };

async function tg<T>(method: string, body?: Record<string, unknown>): Promise<TgResult<T>> {
  const token = env.telegramToken();
  if (!token) return { ok: false, description: "TELEGRAM_BOT_TOKEN is not configured" };
  try {
    const response = await fetch(`${env.telegramApiBase()}/bot${token}/${method}`, {
      method: body ? "POST" : "GET",
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });
    const json = (await response.json().catch(() => ({ ok: false, description: `HTTP ${response.status}` }))) as TgResult<T>;
    return json;
  } catch (error) {
    // The token is part of the URL — make sure it never ends up in an error message.
    const message = error instanceof Error ? error.message.replaceAll(token, "***") : "request failed";
    return { ok: false, description: message };
  }
}

export async function sendTelegramText(chatId: string, text: string) {
  const res = await tg<{ message_id: number }>("sendMessage", {
    chat_id: chatId,
    text,
    link_preview_options: { is_disabled: false },
  });
  return res.ok
    ? { ok: true as const, externalId: String(res.result?.message_id ?? "") }
    : { ok: false as const, error: res.description ?? `Telegram error ${res.error_code ?? ""}`.trim() };
}

export async function sendTelegramTyping(chatId: string) {
  await tg("sendChatAction", { chat_id: chatId, action: "typing" });
}

export async function telegramGetMe() {
  return tg<{ id: number; username: string; first_name: string }>("getMe");
}

export async function telegramWebhookInfo() {
  return tg<{ url: string; pending_update_count: number; last_error_date?: number; last_error_message?: string }>("getWebhookInfo");
}

export async function telegramSetWebhook(url: string) {
  return tg<boolean>("setWebhook", {
    url,
    secret_token: env.telegramWebhookSecret(),
    allowed_updates: ["message"],
    max_connections: 20,
    drop_pending_updates: false,
  });
}
