import "server-only";

/**
 * Server-only access to environment variables. Nothing in this file may be imported by a
 * client component — `server-only` makes the build fail if that happens.
 */

function read(name: string): string {
  return (process.env[name] ?? "").trim();
}

export const env = {
  appBaseUrl: () => read("APP_BASE_URL").replace(/\/$/, ""),
  databaseUrl: () => read("DATABASE_URL"),
  databaseSsl: () => (read("DATABASE_SSL") || "require") !== "disable",

  adminEmail: () => read("ADMIN_EMAIL").toLowerCase(),
  adminPassword: () => process.env.ADMIN_PASSWORD ?? "",
  authSecret: () => read("AUTH_SECRET"),

  openaiKey: () => read("OPENAI_API_KEY"),
  openaiModel: () => read("OPENAI_MODEL") || "gpt-6-luna",
  openaiEmbeddingModel: () => read("OPENAI_EMBEDDING_MODEL") || "text-embedding-3-small",
  openaiBaseUrl: () => (read("OPENAI_BASE_URL") || "https://api.openai.com/v1").replace(/\/$/, ""),

  telegramToken: () => read("TELEGRAM_BOT_TOKEN"),
  telegramWebhookSecret: () => read("TELEGRAM_WEBHOOK_SECRET"),
  telegramAdminChatId: () => read("TELEGRAM_ADMIN_CHAT_ID"),
  /** Overridable for tests only. */
  telegramApiBase: () => (read("TELEGRAM_API_BASE") || "https://api.telegram.org").replace(/\/$/, ""),

  whatsappToken: () => read("WHATSAPP_ACCESS_TOKEN"),
  whatsappPhoneNumberId: () => read("WHATSAPP_PHONE_NUMBER_ID"),
  whatsappVerifyToken: () => read("WHATSAPP_VERIFY_TOKEN"),
  whatsappAppSecret: () => read("WHATSAPP_APP_SECRET"),
  graphApiVersion: () => read("META_GRAPH_API_VERSION") || "v23.0",
  /** Overridable for tests only. */
  graphApiBase: () => (read("META_GRAPH_API_BASE") || "https://graph.facebook.com").replace(/\/$/, ""),

  cronSecret: () => read("CRON_SECRET"),
};

export type IntegrationId = "telegram" | "whatsapp" | "ai" | "database";

/** Which required variables are missing for each integration. */
export function missingConfig(id: IntegrationId): string[] {
  const required: Record<IntegrationId, [string, () => string][]> = {
    database: [["DATABASE_URL", env.databaseUrl]],
    ai: [["OPENAI_API_KEY", env.openaiKey]],
    telegram: [
      ["TELEGRAM_BOT_TOKEN", env.telegramToken],
      ["TELEGRAM_WEBHOOK_SECRET", env.telegramWebhookSecret],
    ],
    whatsapp: [
      ["WHATSAPP_ACCESS_TOKEN", env.whatsappToken],
      ["WHATSAPP_PHONE_NUMBER_ID", env.whatsappPhoneNumberId],
      ["WHATSAPP_VERIFY_TOKEN", env.whatsappVerifyToken],
      ["WHATSAPP_APP_SECRET", env.whatsappAppSecret],
    ],
  };
  return required[id].filter(([, get]) => !get()).map(([name]) => name);
}

/** Shows only enough of a secret to recognise it: "••••••••a1b2". Never the full value. */
export function maskSecret(value: string): string {
  if (!value) return "";
  if (value.length <= 8) return "••••••••";
  return `••••••••${value.slice(-4)}`;
}
