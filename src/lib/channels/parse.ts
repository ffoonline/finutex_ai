/**
 * Pure parsers that turn platform webhook payloads into normalised inbound events.
 * Kept free of I/O so they can be unit-tested with recorded payloads.
 */

export type InboundEvent = {
  platform: "telegram" | "whatsapp";
  /** Idempotency key: one per platform event. */
  eventKey: string;
  chatId: string;
  messageId: string;
  customerName: string | null;
  customerHandle: string | null;
  kind: "text" | "command" | "unsupported";
  text: string;
  /** For unsupported messages, the original type (photo, voice, sticker…). */
  originalType?: string;
  /** Language reported by the platform for the user (Telegram `language_code`). */
  languageCode?: string | null;
  timestamp: number;
};

export type StatusEvent = {
  externalId: string;
  status: "sent" | "delivered" | "read" | "failed";
  error: string | null;
  recipient: string | null;
};

// ── Telegram ────────────────────────────────────────────────────────────────

type TgUser = { id: number; is_bot?: boolean; first_name?: string; last_name?: string; username?: string; language_code?: string };
type TgMessage = {
  message_id: number;
  date: number;
  chat: { id: number; type: string; title?: string };
  from?: TgUser;
  text?: string;
  caption?: string;
  [key: string]: unknown;
};
export type TgUpdate = { update_id: number; message?: TgMessage; [key: string]: unknown };

const TG_MEDIA = ["photo", "video", "voice", "audio", "document", "sticker", "animation", "video_note", "contact", "location", "venue", "poll", "dice"];

export function parseTelegramUpdate(update: TgUpdate): InboundEvent | { ignore: string } {
  if (typeof update?.update_id !== "number") return { ignore: "invalid_update" };
  const message = update.message;
  if (!message) return { ignore: "not_a_new_message" };
  if (message.chat?.type !== "private") return { ignore: "non_private_chat" };
  if (message.from?.is_bot) return { ignore: "from_bot" };

  const from = message.from;
  const name = [from?.first_name, from?.last_name].filter(Boolean).join(" ").trim() || null;
  const base = {
    platform: "telegram" as const,
    eventKey: `update:${update.update_id}`,
    chatId: String(message.chat.id),
    messageId: String(message.message_id),
    customerName: name ? name.slice(0, 120) : null,
    customerHandle: from?.username ? `@${from.username}`.slice(0, 64) : null,
    timestamp: message.date * 1000,
    languageCode: typeof from?.language_code === "string" ? from.language_code.slice(0, 8) : null,
  };

  if (typeof message.text === "string" && message.text.trim()) {
    const text = message.text.trim();
    const isCommand = /^\/[a-z0-9_]+(@\w+)?(\s|$)/i.test(text);
    return { ...base, kind: isCommand ? "command" : "text", text };
  }
  const originalType = TG_MEDIA.find((type) => type in message) ?? "unknown";
  return { ...base, kind: "unsupported", text: `[${originalType}]${message.caption ? ` ${String(message.caption).slice(0, 500)}` : ""}`, originalType };
}

// ── WhatsApp Cloud API ─────────────────────────────────────────────────────

type WaMessage = {
  from: string;
  id: string;
  timestamp: string;
  type: string;
  text?: { body?: string };
  button?: { text?: string; payload?: string };
  interactive?: { type?: string; button_reply?: { title?: string }; list_reply?: { title?: string; description?: string } };
  image?: { caption?: string };
  video?: { caption?: string };
  document?: { caption?: string };
};
type WaStatus = { id: string; status: string; recipient_id?: string; errors?: { code?: number; title?: string; message?: string }[] };
export type WaPayload = {
  object?: string;
  entry?: {
    id?: string;
    changes?: {
      field?: string;
      value?: {
        messaging_product?: string;
        metadata?: { phone_number_id?: string; display_phone_number?: string };
        contacts?: { wa_id?: string; profile?: { name?: string } }[];
        messages?: WaMessage[];
        statuses?: WaStatus[];
      };
    }[];
  }[];
};

export function parseWhatsAppPayload(payload: WaPayload, expectedPhoneNumberId?: string) {
  const messages: InboundEvent[] = [];
  const statuses: StatusEvent[] = [];
  const ignored: string[] = [];

  if (payload?.object !== "whatsapp_business_account") return { messages, statuses, ignored: ["not_whatsapp_business_account"] };

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      if (change.field !== "messages" || !change.value) continue;
      const value = change.value;
      if (expectedPhoneNumberId && value.metadata?.phone_number_id && value.metadata.phone_number_id !== expectedPhoneNumberId) {
        ignored.push("other_phone_number");
        continue;
      }
      const names = new Map((value.contacts ?? []).map((c) => [c.wa_id ?? "", c.profile?.name ?? null]));

      for (const message of value.messages ?? []) {
        if (!message?.id || !message.from) continue;
        const base = {
          platform: "whatsapp" as const,
          eventKey: `msg:${message.id}`,
          chatId: message.from,
          messageId: message.id,
          customerName: names.get(message.from)?.slice(0, 120) ?? null,
          customerHandle: `+${message.from}`.slice(0, 32),
          timestamp: Number(message.timestamp) * 1000 || Date.now(),
        };
        let text: string | undefined;
        if (message.type === "text") text = message.text?.body;
        else if (message.type === "button") text = message.button?.text;
        else if (message.type === "interactive") text = message.interactive?.button_reply?.title ?? message.interactive?.list_reply?.title;

        if (message.type === "reaction" || message.type === "system" || message.type === "ephemeral") {
          ignored.push(`type_${message.type}`);
          continue;
        }
        if (text && text.trim()) {
          messages.push({ ...base, kind: "text", text: text.trim() });
        } else {
          const caption = message.image?.caption ?? message.video?.caption ?? message.document?.caption;
          messages.push({ ...base, kind: "unsupported", text: `[${message.type}]${caption ? ` ${caption.slice(0, 500)}` : ""}`, originalType: message.type });
        }
      }

      for (const status of value.statuses ?? []) {
        if (!status?.id || !["sent", "delivered", "read", "failed"].includes(status.status)) continue;
        const error = status.errors?.[0];
        statuses.push({
          externalId: status.id,
          status: status.status as StatusEvent["status"],
          error: error ? `${error.code ?? ""} ${error.title ?? error.message ?? ""}`.trim() : null,
          recipient: status.recipient_id ?? null,
        });
      }
    }
  }
  return { messages, statuses, ignored };
}
